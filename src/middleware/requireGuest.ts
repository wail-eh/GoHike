import * as express from 'express';

/** Only continue if the user is logged out. */
export function requireGuest(req: express.Request, res: express.Response, next: express.NextFunction) {
    if (req.session.userId) {
        res.redirect('/');
        return;
    }
    next();
}
