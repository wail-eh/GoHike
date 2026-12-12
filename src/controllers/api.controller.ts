import * as express from 'express';
import { GuideModel } from '../models';
import { BaseController } from './base.controller';

// the public api that gives the guides as json to other programs
export class ApiController extends BaseController {

    constructor() {
        super("/api");
    }

    initializeRoutes() {
        this.router.get("/guides", (req, res, next) => {
            this.getGuides(req, res).catch(next);
        });
    }

    // sends the guides as json
    // the filters text difficulty and maxDuration are optional
    // if a filter is wrong i send status 400 with the errors
    async getGuides(req: express.Request, res: express.Response) {
        const errors: string[] = [];

        const text = String(req.query.text || "").trim();
        if (text.length > 100) {
            errors.push("The search text can be at most 100 characters.");
        }

        const difficulty = String(req.query.difficulty || "");
        if (difficulty !== "" && !["easy", "moderate", "hard"].includes(difficulty)) {
            errors.push("The difficulty must be easy, moderate or hard.");
        }

        let maxDuration: number | null = null;
        if (req.query.maxDuration) {
            maxDuration = Number(req.query.maxDuration);
            if (!Number.isInteger(maxDuration) || maxDuration <= 0) {
                errors.push("The maximum duration must be a whole number of minutes, greater than 0.");
            }
        }

        if (errors.length > 0) {
            res.status(400).json({ errors });
            return;
        }

        const guideModel = new GuideModel();
        const guides = await guideModel.search(text, difficulty, maxDuration);
        res.json(guides);
    }
}