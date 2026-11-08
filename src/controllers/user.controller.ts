import * as express from 'express';
import { User } from '../models';
import { BaseController } from './base.controller';

export class UserController extends BaseController {

    constructor() {
        super("/user");
    }

    initializeRoutes(): void {
        this.router.get("/success", this.success.bind(this));

        this.router.get("/add", this.addGet.bind(this));
        this.router.post("/add", this.addPost.bind(this));
    }

    success(req: express.Request, res: express.Response): void {
        const user: User = (req.session as any).user;
        if (user) {
            // Render the success page
            res.render("addSuccess", user);
        } else {
            // No user found, redirect to the addUser page
            res.redirect("add");
        }
    }

    addGet(req: express.Request, res: express.Response): void {
        console.log("GET request received for /add");

        const sessionData: any = req.session;
        res.render("addUser", {
            errors: sessionData.errors,
            inputs: sessionData.inputs
        });
    }

    addPost(req: express.Request, res: express.Response): void {
        console.log("POST request received for /add");

        // Contains the errors found during validation
		const errors = new Map<string, string>();
		// Contains the input values that validated correctly
		// This way, when an error is found you only have to retype the wrong fields
		const inputs = new Map<string, string>();

        // Get the form field called "username" that was posted here
        const username: string = req.body.userName;
        // User name is mandatory: first check whether it was given
        if (!this._isGiven(username)) {
            // If an error occurs, put it in the "errors" datastructure
            // The next line means we will dusplay "Please enter a username" in the HTML element called "userNameError"
            errors.set("userNameError", "Please enter a username.");
        } else {
            // If a value was entered correctly, put it in the "inputs" datastructure
            // In this case the value will be placed in the HTML input field "userName" because it was correct
            inputs.set("userName", username);
        }

        // Password is mandatory: check if it was given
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

        // Email field should be a valid email
        const email: string = req.body.email;
        if (!this._isEmailValid(email)) {
            errors.set("emailError", "Please enter your email.");
        } else {
            inputs.set("email", email);
        }

        // First name
        const firstname: string = req.body.firstName;
		if (!this._isGiven(firstname)) {
			errors.set("firstNameError", "Please enter your first name.");
        } else {
			inputs.set("firstName", firstname);
        }

        // Last name
        const lastname: string = req.body.lastName;
        if (!this._isGiven(lastname)) {
            errors.set("lastNameError", "Please enter your last name.");
        } else {
            inputs.set("lastName", lastname);
        }

        // Gender
        const gender: string = req.body.gender;
        if (!this._isGiven(gender)) {
            errors.set("genderError", "Please select your gender.");
        } else {
            inputs.set("gender", gender);
        }

        // Birthday
        const birthday: string = req.body.birthday;
        if (!this._isGiven(birthday)) {
            errors.set("birthdayError", "Please enter your birthday.");
        } else {
            inputs.set("birthday", birthday);
        }
		
        const sessionData: any = req.session;
		if (errors.size > 0) {
			sessionData.errors = Object.fromEntries(errors);
			sessionData.inputs = Object.fromEntries(inputs);
			res.redirect("add");
		} else {
            sessionData.errors = {};
			sessionData.inputs = {};
			sessionData.user = {
                firstname,
                lastname,
                username,
                password,
                email,
                gender,
                birthday: new Date(birthday)
            } as User;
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
		if (param == null)
			return false;
		else
			return param.trim().length > 0;
	}

    /**
	 * Check if a string is a valid email
	 * 
	 * @param {string} email Email string
	 * @returns {boolean} Valid or not
	 */
	private _isEmailValid(email: string): boolean {
		const atIdx = email.indexOf("@");
		const dotIdx = email.indexOf(".");
		
		return atIdx != -1 && dotIdx != -1 && dotIdx > atIdx;
	}
}
