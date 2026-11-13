import * as express from 'express';
import * as argon2 from 'argon2'; // currently the strongest password hashing algorithm :D
import { Gender, NewUser, UserModel } from '../models';
import { BaseController } from './base.controller';

export class UserController extends BaseController {

    constructor() {
        super("/user");
    }

    initializeRoutes() {
        this.router.get("/success", this.success.bind(this));

        this.router.get("/add", this.addGet.bind(this));
        // Forward failed database lookups to Express's error handler.
        this.router.post("/add", (req, res, next) => {
            this.addPost(req, res).catch(next);
        });
    }

    success(req: express.Request, res: express.Response) {
        const registration = (req.session as any).registration;
        if (registration) {
            // confirmation WITHOUT keeping the password hash in the session
            res.render("addSuccess", { ...registration });
        } else {
            // No user found, redirect to the addUser page
            res.redirect("add");
        }
    }

    addGet(req: express.Request, res: express.Response) {
        console.log("GET request received for /add");

        const sessionData: any = req.session;
        res.render("addUser", {
            errors: sessionData.errors,
            inputs: sessionData.inputs
        });
    }

    async addPost(req: express.Request, res: express.Response) {
        console.log("POST request received for /add");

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
		
        const sessionData: any = req.session;
        // remove the old object because it can contain the password hash
        delete sessionData.user;
		if (errors.size > 0) {
			sessionData.errors = Object.fromEntries(errors);
			sessionData.inputs = Object.fromEntries(inputs);
			res.redirect("add");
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

            sessionData.errors = {};
			sessionData.inputs = {};
            // this is just to display the confirmation page, not an authenticated session yet
            sessionData.registration = {
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName
            };
			res.redirect("success");
		}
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
