import * as express from 'express';
import * as argon2 from 'argon2'; // currently the strongest password hashing algorithm :D
import { Gender, GuideModel, NewUser, User, UserModel } from '../models';
import { BaseController } from './base.controller';
import { requireLogin } from '../middleware/requireLogin';
import { requireGuest } from '../middleware/requireGuest';
import { FollowModel } from '../models/follow.model';
import { DatabaseError } from 'pg';
import multer = require('multer');
const sharp = require('sharp');

/** Parse for to get picture and check for size and format*/ 
const parseAccountEditForm = multer({
    storage: multer.memoryStorage(),
    limits: {fileSize: 5 * (2**20), files: 1, fields: 9}
}).single('profilePicture');

/** db error code for uniqueness violation */
function isUniqueViolationError(error: unknown, constraint: string): boolean {
    return error instanceof DatabaseError 
    && error.code === '23505' 
    && error.constraint === constraint;
}


export class UserController extends BaseController {

    constructor() {
        super("/user");
    }

    initializeRoutes() {
        // moved this from app.ts so it only reads forms under /user because it essentially acted as a bottleneck:
        // the app-wide parser could reject a large GPX route before the request reached the guide controller's parser, which has a higher limit
        this.router.use(express.urlencoded({ extended: true }));

        this.router.get("/registration", requireGuest, this.registrationGet.bind(this));
        // Forward failed database lookups to Express's error handler.
        this.router.post("/registration", requireGuest, (req, res, next) => {
            this.registrationPost(req, res).catch(next);
        });
        this.router.get('/login', requireGuest, this.loginGet.bind(this));
        this.router.post('/login', requireGuest, (req, res, next) => {
            this.loginPost(req, res, next).catch(next);
        });
        this.router.post('/logout', requireLogin, this.logout.bind(this));
        // Example of using the requireLogin middleware to protect a route
        this.router.get('/account', requireLogin, (req, res, next) => {
            this.accountGet(req, res).catch(next);
        });
        this.router.get('/account/edit', requireLogin, (req, res, next) => {
            this.editAccountGet(req, res).catch(next);
        });
        this.router.post('/account/edit', requireLogin, (req, res, next) => {
            parseAccountEditForm(req, res, error => {
                this.editAccountPost(req, res, error).catch(next);
            })
        });
        
        this.router.get('/profile/:id', requireLogin, (req, res, next) => {
            this.profileGet(req, res).catch(next);
        });

        this.router.get('/profile/:id/picture', requireLogin, (req, res, next) => {
            this.profilePictureGet(req, res).catch(next);
        });

        this.router.post('/profile/:id/follow', requireLogin, (req, res, next) =>{
            this.profileFollowPost(req, res).catch(next);
        });

        this.router.get('/profile/:id/followers', requireLogin, (req, res, next) => {
            this.profileConnectionsGet(req, res, 'followers').catch(next);
        });

        this.router.get('/profile/:id/following', requireLogin, (req, res, next) => {
            this.profileConnectionsGet(req, res, 'following').catch(next);
        });
    }

    /** Display an empty registration form. */
    registrationGet(req: express.Request, res: express.Response) {
        res.render("registration", {
            errors: new Map(),
            inputs: new Map()
        });
    }

    /** Validate registration and display either field errors or the account confirmation. */
    async registrationPost(req: express.Request, res: express.Response) {
        // Contains the errors found during validation
		const errors = new Map<string, string>();
		// Contains the input values that validated correctly
		// This way, when an error is found you only have to retype the wrong fields
		const inputs = new Map<string, string>();

        const userModel = new UserModel();

        const username: string = req.body.userName;
        if (!this._isGiven(username)) {
            errors.set("userNameError", "Please enter a username.");
        } else if (await userModel.findByUsername(username)) {
            errors.set("userNameError", "This username is already taken.");
        } else {
            inputs.set("userName", username);
        }

        // Password is mandatory: check if it was given and if they match
		const password: string = req.body.password;
		const password2: string = req.body.password2;
        if (!this._isValidPassword(password)) {
			errors.set("passwordError", "Your password must at least contain: 1 lowercase character, 1 uppercase character, 1 number and 1 symbol");
		}
        if (!this._isValidPassword(password2)) {
			errors.set("password2Error", "Your confirmation password must at least contain: 1 lowercase character, 1 uppercase character, 1 number and 1 symbol");
		}
		if (password !== password2) {
			errors.set("password2Error", "Your passwords do not match!");
        }

        // Email is mandatory: check if it was given, otherwise check if it is valid and unique
        const email: string = req.body.email;
        if (!this._isGiven(email)) {
            errors.set("emailError", "Please enter your email.");
        } else if (!this._isEmailValid(email)) {
            errors.set("emailError", "Please enter a valid email address.");
        } else if (await userModel.findByEmail(email)) {
            errors.set("emailError", "This email is already used by another account.");
        } else {
            inputs.set("email", email);
        }

        // First name (optional)
        const firstName: string = req.body.firstName;
        if (this._isGiven(firstName)) {
			inputs.set("firstName", firstName);
        }

        // Last name (optional)
        const lastName: string = req.body.lastName;
        if (this._isGiven(lastName)) {
            inputs.set("lastName", lastName);
        }

        // Gender (optional): check if it is one of the allowed values, otherwise ignore it
        const gender: string = req.body.gender;
        if (this._isGiven(gender)) {
            if (["male", "female", "unspecified"].includes(gender)) {
                inputs.set("gender", gender);
            } else {
                errors.set("genderError", "Please select one of the listed gender options.");
            }
        }

        // Birthday (optional): check if it is a valid date, otherwise ignore it
        const birthday: string = req.body.birthday;
        if (this._isGiven(birthday)) {
            if (this._isValidDate(birthday)) {
                inputs.set("birthday", birthday);
            } else {
                errors.set("birthdayError", "Please enter a valid birthday.");
            }
        }
		
		if (errors.size > 0) {
            // we just re-render the registration page with the errors and the valid inputs
            res.status(400).render("registration", { errors, inputs });
		} else {
            // hash the password and then create the user in the database
            const passwordHash = await argon2.hash(password);
            const newUser: NewUser = {
                username: inputs.get("userName")!,
                email: inputs.get("email")!,
                passwordHash,
                firstName: inputs.get("firstName"),
                lastName: inputs.get("lastName"),
                gender: inputs.get("gender") as Gender,
                birthday: inputs.get("birthday")
            };
            let user: User;
            try {
                user = await userModel.create(newUser);
            }  catch (error) {
                if (isUniqueViolationError(error, "users_email_unique")) {
                    errors.set("emailError", "This email is already used by another account.");
                } else if (isUniqueViolationError(error, "users_username_unique")) {
                    errors.set("userNameError", "This username is already taken.");
                } else {
                    throw error;
                }

                res.status(409).render("registration", { errors, inputs });
                return;
            }

            // we pass only the confirmation fields to the view WITHOUT the password hash
            res.render("registrationSuccess", {
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName
            });
		}
    }

    /** Display the login page. */
    loginGet(req: express.Request, res: express.Response) {
        res.render('login', {
            username: '',
            error: ''
        });
    }

    /** Check the credentials and save the user's UUID in a new session. */
    async loginPost(req: express.Request, res: express.Response, next: express.NextFunction) {
        const username: string = req.body.userName;
        const password: string = req.body.password;

        // first we check if both fields are given, otherwise we return an error
        if (!this._isGiven(username) || !this._isGiven(password)) {
            res.status(400).render('login', {
                username: this._isGiven(username) ? username : '',
                error: 'Please enter your username and password.'
            });
            return;
        }

        const user = await new UserModel().findByUsername(username);
        // do NOT re hash the password and compare it to the database, as it would be a different hash
        // every time, instead, we use argon2's verify function to check if the password matches the hash
        if (!user || !await argon2.verify(user.passwordHash, password)) {
            res.status(401).render('login', {
                username,
                error: 'Invalid username or password.'
            });
            return;
        }

        // we start a new session before storing the user's UUID
        req.session.regenerate(error => {
            // if there was an error we pass it to express error handler
            if (error) {
                next(error);
                return;
            }

            req.session.userId = user.id;
            // we save the session before redirecting so the next request can read it
            req.session.save(error => {
                if (error) {
                    next(error);
                    return;
                }
                res.redirect('/user/account');
            });
        });
    }

    /** Delete the session and clear the browser cookie when logging out. */
    logout(req: express.Request, res: express.Response, next: express.NextFunction) {
        req.session.destroy(error => {
            if (error) {
                next(error);
                return;
            }
            res.clearCookie('gohike.sid', { path: '/' });
            res.redirect('/');
        });
    }

    /** Helper function to retrieve the user's account information form the db */
    private async getAccountUser(req: express.Request, res: express.Response) {
        // requireLogin has already checked that we have a userId in the session
        const user = await new UserModel().findById(req.session.userId!);
        if (!user) {
            // if the user was deleted from the database, we log them out and redirect to login page
            delete req.session.userId;
            res.redirect(303, '/user/login');
        }
        return user;
    }
    
    /** Show the account page after requireLogin lets the request through. */
    async accountGet(req: express.Request, res: express.Response) {
        // requireLogin already checked that we have a userId in the session
        const user = await this.getAccountUser(req, res);

        const followModel = new FollowModel();
        const followers = await followModel.listFollowers(user.id);
        const following = await followModel.listFollowing(user.id);
        const guides = await new GuideModel().findAll(user.id);

        res.render('account', {
            id: user.id,
            username: user.username, 
            firstName: user.firstName, 
            lastName: user.lastName,
            gender: user.gender,
            email: user.email, 
            followers: followers, 
            following: following,
            guides: guides
        });
    }

    /** retrieves the user's profile picture if it exists; else gives the default one */
    private async profilePictureGet(req: express.Request, res: express.Response) {
        const id  = req.params.id;

        const picture = await new UserModel().findProfilePicture(id);
        res.set('Cache-Control', 'private, no-store');

        if (picture === null) {
            res.redirect('/css/defaultpp.webp');
            return;
    }

    res.type('image/webp').send(picture);
}

    /** helper for the functions below*/
    private renderEditAccount(res: express.Response, user: User, emailError = '', ProfileError = '') {
        res.render('editAccount', {
            username: user.username, 
            firstName: user.firstName, 
            lastName: user.lastName,
            gender: user.gender,
            birthday: user.birthday,
            email: user.email,
            emailError: emailError,
            ProfileError: ProfileError,
            passwordError: res.locals.passwordError ?? ''
        });
    }

    /** calls the helper function to get the account user to be edited*/
    async editAccountGet(req: express.Request, res: express.Response) {
        const user = await this.getAccountUser(req, res);
        if (!user) {
            // is already checked; 
            return;
        }
        this.renderEditAccount(res, user);
    }

    //** Updates the user's account information, if valid */
    async editAccountPost(req: express.Request, res: express.Response, UploadError?: unknown) {
        const user = await this.getAccountUser(req, res);
        if (!user) {
            // is already checked; 
            return;
        }

        if (UploadError) {
            const msg = UploadError instanceof multer.MulterError 
                && UploadError.code === 'LIMIT_FILE_SIZE'
                ? 'The profile picture must be 5MB or smaller.'
                : 'uploading failed.';
            this.renderEditAccount(res.status(400), user, '', msg);
            return;
        }
        
        const readText = (value: unknown): string =>
            typeof value === 'string' ? value.trim() : '';

        const body = req.body ?? {};
        
        const firstName = readText(body.firstName);
        const lastName = readText(body.lastName);
        const gender = readText(body.gender);
        const birthday = readText(body.birthday);
        
        const email = readText(body.email);
        const {currentPassword, newPassword, confirmPassword} = body;

        let profilePictureWebp: Buffer | null = null;
        let passwordChange: {oldHash: string, newHash: string } | undefined;

        // password form/regex check, create new hash if no error

        if (currentPassword || newPassword || confirmPassword) {
            
            if (typeof newPassword !== 'string' || !this._isValidPassword(newPassword)) {
                res.locals.passwordError = 'Your password must be at least 8 characters long and contain: 1 lowercase character, 1 uppercase character, 1 number and 1 symbol';
                this.renderEditAccount(res.status(400), user);
                return;
            }

            if (newPassword !== confirmPassword) {
                res.locals.passwordError = "new passwords missmatch";
                this.renderEditAccount(res.status(400), user);
                return;
            }

            if (!user.passwordHash || !(await argon2.verify(user.passwordHash, currentPassword))) {
                res.locals.passwordError = "The password you filled in 'current password' does not match your actual password";
                this.renderEditAccount(res.status(403), user);
                return;
            }
            
            // if no errors, password gets changed 
            passwordChange = {
                oldHash: user.passwordHash,
                newHash: await argon2.hash(newPassword) 
            }
        }


        //no chanegs made, no db query
        if (!email && !firstName && !lastName && !gender && !birthday && !req.file && !passwordChange) {
            this.renderEditAccount(res.status(400), user, "", "No change were made, thus no updates have been made");
            return;
        }

        if (email && !this._isEmailValid(email)) {
            this.renderEditAccount(res.status(400), user, "Please enter a valid email address.");
            return;
        }
        if (gender !== '' && gender !== 'male' && gender !== 'female' && gender !== 'unspecified') {
            this.renderEditAccount(res.status(400), user,"", "Please select one of the listed gender options.");
            return;
        }
        if (birthday && !this._isValidDate(birthday)) {
            this.renderEditAccount(res.status(400), user,"", "Please enter a valid birthday.");
            return;
        }

        

        // requests (image) file; no file, skips and go to next try
        if (req.file) {
            try {
                const image = sharp(req.file.buffer, {limitInputPixels: 40_000_000});
                const { format } = await image.metadata(); 

                if (format !== 'jpeg' && format !== 'png' && format !== 'webp') {
                    this.renderEditAccount(res.status(400), user, '', 'Invalid format, picture should be JPEG, PNG or WebP.');
                    return;
                }
                profilePictureWebp = await image.resize(256,256).webp().toBuffer();
                
            } catch (error) {
                console.error('Profile')
                this.renderEditAccount(res.status(400), user, '', 'Image could not be uploaded. Try another image.');
                return;
            }
        }

        //try to update the user profile
        try {
            const updated = await new UserModel().updateUser(user.id, {
                email: email || null,
                firstName: firstName || null,
                lastName: lastName || null,
                gender: gender || null,
                birthday: birthday || null,
                profilePictureWebp: profilePictureWebp},
                passwordChange
            );

            //user has been deleted from the database, they get logged out and redirected
            if (!updated) {
                delete req.session.userId;
                res.redirect(303, '/user/login');
                return;
            }   
        } catch (error) {
            if (!isUniqueViolationError(error, "users_email_unique")) {
                throw error
            }
            this.renderEditAccount(res.status(409), 
                user, 
                "This email is already used by another account. Please use a different email address."
            );
            return;
        }
        res.redirect(303, '/user/account');
    }

    /** Get the profile page that a user requests when visiting another user's profile page  */
    async profileGet(req: express.Request, res: express.Response) {
        const profileId = req.params.id;
        const user = await new UserModel().findById(profileId);
        const viewerId = req.session.userId!;

        if (!user) {
            res.status(404).send('Profile Not found. (ID doesnt match any existing user)')
            return;
        }

        // user shouldnt try to look at his own profileView
        if (user.id === viewerId) {
            res.redirect(303, '/user/account');
            return;
        }

        const { id, username } = user;
        const followModel = new FollowModel();
        const followers = await followModel.listFollowers(id);
        const following = await followModel.listFollowing(id);
        const isFollower = await followModel.isFollower(viewerId, id);

        const guides = await new GuideModel().findAll(id);

        res.render('profileView', {
            username: username,
            profile: {username, id},
            followers: followers,
            following: following,
            isFollower: isFollower,
            guides: guides
        });
        
    }

    /** Used when a visiting user send a follow post request, respond with a json to not have them reload the page */
    async profileFollowPost(req: express.Request, res: express.Response) {
        const followerId = req.session.userId!;
        const action = req.body?.action;

        if (action !== 'follow' && action !== 'unfollow') {
            res.status(400).json({ error: 'Invalid follow action'});
            return;
        }

        const targetUser = await new UserModel().findById(req.params.id);

        if (!targetUser) {
            res.status(404).send('User not found');
            return;
        }

        if (followerId === targetUser.id) {
            res.status(400).json({error: "You can't follow yourself"})
            return;
        }

        const followModel = new FollowModel();
        const setFollow = action === 'follow';

        await followModel.setFollowing(followerId, targetUser.id, setFollow);

        const followers = await followModel.listFollowers(targetUser.id)
        res.json({ isFollower: setFollow, followers });
    }

    /** triggered by clicking on the follow-er/-ing counters; will retrieve the respective asked lists from the db  */
    private async profileConnectionsGet( req: express.Request, res: express.Response, kind: 'followers' | 'following') {
        const followerId = req.params.id;
        const followModel = new FollowModel();

        const users = kind === 'followers'
            ? await followModel.listFollowers(followerId)
            : await followModel.listFollowing(followerId);

        res.json(users);
    }    





    /** force password to contain 1 lowercase char, 1 uppercase char, 1 number,  1 symbol */
    private _isValidPassword(password: string) : boolean {
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[\p{P}\p{S}]).{8,128}$/u;
        return passwordRegex.test(password);
    }
     
        /**
         * Check if a string is actually provided
         * 
         * @param {string} param Provided string
         * @returns {boolean} Valid or not
         */
        private _isGiven(param: string): boolean {
            return typeof param === "string" && param.trim().length > 0;
	}

    /**
	 * Check if a string is a valid email
	 * 
	 * @param {string} email Email string
	 * @returns {boolean} Valid or not
	 */
	private _isEmailValid(email: string): boolean {
        // No, I did not write this regex, I am too sane for this. 
        // Source: https://github.com/seanpmaxwell/ts-validators/blob/311c905740a6f3a546e19f1d390e8849f3886178/src/validators.ts#L5
		return this._isGiven(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
	}

    /**
     * Check whether the birthday is a real date in YYYY-MM-DD format.
     *
     * @param {string} date Submitted date
     * @returns {boolean} Valid or not
     */
    private _isValidDate(date: string): boolean {
        // check if the date is a string and follows the YYYY-MM-DD format
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)
            || date.startsWith("0000")) {
            return false;
        }

        // compare the dates after conversion to see if they match
        const temp = new Date(`${date}T00:00:00.000Z`);
        return !Number.isNaN(temp.getTime()) && temp.toISOString().slice(0, 10) === date;
    }
}
