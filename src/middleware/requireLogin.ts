import * as express from 'express';

// we extend the SessionData (from express-session) to include the UUID of the user
declare module 'express-session' {
    interface SessionData {
        userId?: string; // optional since the user may not be logged in yet
    }
}

/** Only continue if the user is logged in. */
export function requireLogin(req: express.Request, res: express.Response, next: express.NextFunction) {
    if (!req.session.userId) {
        res.redirect('/user/login');
        return;
    }
    next(); // continue to the next middleware or route if the user is logged in
}
