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

    // sends all the guides as json
    async getGuides(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guides = await guideModel.findAll();
        res.json(guides);
    }
}