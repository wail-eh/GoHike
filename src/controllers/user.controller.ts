import * as express from 'express';
import * as argon2 from 'argon2'; // currently the strongest password hashing algorithm :D
import { Gender, NewUser, UserModel } from '../models';
import { BaseController } from './base.controller';
import { requireLogin } from '../middleware/requireLogin';
import { requireGuest } from '../middleware/requireGuest';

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
        if (!this._isGiven(password)) {
			errors.set("passwordError", "Please enter a password.");
		}
		if (!this._isGiven(password2)) {
			errors.set("password2Error", "Please enter your password again.");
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
            errors.set("emailError", "An account with this email already exists.");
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
            const user = await userModel.create(newUser);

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

    /** Show the account page after requireLogin lets the request through. */
    async accountGet(req: express.Request, res: express.Response) {
        // requireLogin already checked that we have a userId in the session
        const user = await new UserModel().findById(req.session.userId!);
        if (!user) {
            // if the account was deleted, we remove the login from the session
            delete req.session.userId;
            res.redirect('/user/login');
            return;
        }
        res.render('account', { username: user.username, email: user.email });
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
