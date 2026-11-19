import * as express from 'express';
import { GuideModel } from '../models';
import { BaseController } from './base.controller';

export class GuideController extends BaseController {

    constructor() {
        super("/guides");
    }

    initializeRoutes() {
        this.router.get("", (req, res, next) => {
            this.list(req, res).catch(next);
        });
        this.router.get("/create", this.createGet.bind(this));
        this.router.get("/:id", (req, res, next) => {
            this.detail(req, res).catch(next);
        });
    }

    async list(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guides = await guideModel.findAll();
        res.json(guides);
    }

    async detail(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guide = await guideModel.findById(req.params.id);
        res.json(guide);
    }
    
    createGet(req: express.Request, res: express.Response) {
        res.render("createGuide", {
            errors: new Map(),
            inputs: new Map()
        });
    }
}