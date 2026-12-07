import * as express from 'express';
import { GuideModel, ReviewModel } from '../models';
import { BaseController } from './base.controller';
import { requireLogin } from '../middleware/requireLogin';


export class GuideController extends BaseController {

    constructor() {
        super("/guides");
    }

    initializeRoutes() {
        this.router.get("", (req, res, next) => {
            this.list(req, res).catch(next);
        });
        this.router.get("/create", requireLogin, this.createGet.bind(this));
        this.router.post("/create", requireLogin, (req, res, next) => {
            this.createPost(req, res).catch(next);
        });
        this.router.get("/search", (req, res, next) => {
            this.searchJson(req, res).catch(next);
        });
        this.router.get("/:id", (req, res, next) => {
            this.detail(req, res).catch(next);
        });

        this.router.post("/:id/reviews", requireLogin, (req, res, next) => {
            this.addReview(req, res).catch(next);
        });
        this.router.post("/:id/reviews/:reviewId/edit", requireLogin, (req, res, next) => {
            this.editReview(req, res).catch(next);
        });
        this.router.post("/:id/reviews/:reviewId/delete", requireLogin, (req, res, next) => {
            this.deleteReview(req, res).catch(next);
        });
        this.router.post("/:id/reviews/:reviewId/replies", requireLogin, (req, res, next) => {
            this.addReply(req, res).catch(next);
        });
    }
    // shows the page with all the guides
    async list(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guides = await guideModel.findAll();
        res.render("guideList", { guides });
    }
    // shows one guide or the 404 page if the guide does not exist
    async detail(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guide = await guideModel.findById(req.params.id);
        if (!guide) {
            res.status(404).render("guideNotFound");
            return;
        }
        res.render("guideDetail", { guide });
    }
    // checks the search filters and sends the matching guides as json for the ajax search
    async searchJson(req: express.Request, res: express.Response) {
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
    // shows the empty form to make a new guide
    createGet(req: express.Request, res: express.Response) {
        res.render("createGuide", {
            errors: new Map(),
            inputs: new Map()
        });
    }
    // checks the form and saves the guide
    // if something is wrong it shows the form again with the errors
    async createPost(req: express.Request, res: express.Response) {
        const errors = new Map<string, string>();
        const inputs = new Map<string, string>();

        const title: string = req.body.title;
        if (!this._isGiven(title)) {
            errors.set("titleError", "Please enter a title.");
        } else if (title.trim().length > 100) {
            errors.set("titleError", "The title can be at most 100 characters.");
        } else {
            inputs.set("title", title.trim());
        }

        const description: string = req.body.description;
        if (!this._isGiven(description)) {
            errors.set("descriptionError", "Please enter a description.");
        } else {
            inputs.set("description", description.trim());
        }

        const location: string = req.body.location;
        if (!this._isGiven(location)) {
            errors.set("locationError", "Please enter a location.");
        } else if (location.trim().length > 100) {
            errors.set("locationError", "The location can be at most 100 characters.");
        } else {
            inputs.set("location", location.trim());
        }

        const difficulty: string = req.body.difficulty;
        if (!["easy", "moderate", "hard"].includes(difficulty)) {
            errors.set("difficultyError", "Please choose a difficulty.");
        } else {
            inputs.set("difficulty", difficulty);
        }

        const durationMinutes: string = req.body.durationMinutes;
        const duration = Number(durationMinutes);
        if (!this._isGiven(durationMinutes)) {
            errors.set("durationMinutesError", "Please enter the estimated duration.");
        } else if (!Number.isInteger(duration) || duration <= 0) {
            errors.set("durationMinutesError", "The duration must be a whole number of minutes, greater than 0.");
        } else {
            inputs.set("durationMinutes", durationMinutes);
        }

        if (errors.size > 0) {
            res.status(400).render("createGuide", { errors, inputs });
            return;
        }

        const guideModel = new GuideModel();
        const id = await guideModel.create({
            authorId: req.session.userId!,
            title: inputs.get("title")!,
            description: inputs.get("description")!,
            location: inputs.get("location")!,
            difficulty: inputs.get("difficulty")!,
            durationMinutes: duration
        });

        res.redirect(`/guides/${id}`);
    }

    // saves a new review for a guide written by the logged in user
    async addReview(req: express.Request, res: express.Response) {
        const reviewModel = new ReviewModel();
        await reviewModel.create({
            guideId: req.params.id,
            authorId: req.session.userId!,
            rating: Number(req.body.rating),
            content: req.body.content
        });
        res.redirect(`/guides/${req.params.id}`);
    }

    // changes the rating and the text of a review
    async editReview(req: express.Request, res: express.Response) {
        const reviewModel = new ReviewModel();
        await reviewModel.update(req.params.reviewId, Number(req.body.rating), req.body.content);
        res.redirect(`/guides/${req.params.id}`);
    }

    // deletes a review and its replies
    async deleteReview(req: express.Request, res: express.Response) {
        const reviewModel = new ReviewModel();
        await reviewModel.delete(req.params.reviewId);
        res.redirect(`/guides/${req.params.id}`);
    }

    // adds a reply under a review written by the logged in user
    async addReply(req: express.Request, res: express.Response) {
        const reviewModel = new ReviewModel();
        await reviewModel.addReply(req.params.reviewId, req.session.userId!, req.body.content);
        res.redirect(`/guides/${req.params.id}`);
    }
    
    // checks if a text is filled in and not only spaces
    private _isGiven(param: string): boolean {
        return typeof param === "string" && param.trim().length > 0;
    }
}