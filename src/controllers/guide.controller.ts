import * as express from 'express';
import { Guide, GuideModel, ReviewModel } from '../models';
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
        this.router.get("/:id/edit", requireLogin, (req, res, next) => {
            this.editGet(req, res).catch(next);
        });
        this.router.post("/:id/edit", requireLogin, (req, res, next) => {
            this.editPost(req, res).catch(next);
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
        await this._showGuidePage(req, res, guide, new Map(), new Map());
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
            pageTitle: "Create a new guide",
            formAction: "/guides/create",
            buttonText: "Create guide",
            errors: new Map(),
            inputs: new Map()
        });
    }

    // checks the form and saves the guide
    // if something is wrong i show the form again with the errors
    async createPost(req: express.Request, res: express.Response) {
        const { errors, inputs } = this._checkGuide(req);

        if (errors.size > 0) {
            res.status(400).render("createGuide", {
                pageTitle: "Create a new guide",
                formAction: "/guides/create",
                buttonText: "Create guide",
                errors,
                inputs
            });
            return;
        }

        const guideModel = new GuideModel();
        const id = await guideModel.create({
            authorId: req.session.userId!,
            title: inputs.get("title")!,
            description: inputs.get("description")!,
            location: inputs.get("location")!,
            difficulty: inputs.get("difficulty")!,
            durationMinutes: Number(inputs.get("durationMinutes"))
        });

        res.redirect(`/guides/${id}`);
    }
    

    // shows the form to edit a guide filled in with its current values
    // only the author of the guide can edit it
    async editGet(req: express.Request, res: express.Response) {
        const guide = await new GuideModel().findById(req.params.id);
        if (!guide) {
            res.status(404).render("guideNotFound");
            return;
        }
        if (guide.authorId !== req.session.userId) {
            res.status(403).send("You can only edit your own guides.");
            return;
        }

        const inputs = new Map<string, string>();
        inputs.set("title", guide.title);
        inputs.set("description", guide.description);
        inputs.set("location", guide.location);
        inputs.set("difficulty", guide.difficulty);
        inputs.set("durationMinutes", String(guide.durationMinutes));

        res.render("createGuide", {
            pageTitle: "Edit guide",
            formAction: `/guides/${guide.id}/edit`,
            buttonText: "Save changes",
            errors: new Map(),
            inputs
        });
    }

    // checks the form and saves the changes of a guide
    // only the author of the guide can edit it
    async editPost(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guide = await guideModel.findById(req.params.id);
        if (!guide) {
            res.status(404).render("guideNotFound");
            return;
        }
        if (guide.authorId !== req.session.userId) {
            res.status(403).send("You can only edit your own guides.");
            return;
        }

        const { errors, inputs } = this._checkGuide(req);

        if (errors.size > 0) {
            res.status(400).render("createGuide", {
                pageTitle: "Edit guide",
                formAction: `/guides/${guide.id}/edit`,
                buttonText: "Save changes",
                errors,
                inputs
            });
            return;
        }

        await guideModel.update(guide.id, {
            title: inputs.get("title")!,
            description: inputs.get("description")!,
            location: inputs.get("location")!,
            difficulty: inputs.get("difficulty")!,
            durationMinutes: Number(inputs.get("durationMinutes"))
        });
        res.redirect(`/guides/${guide.id}`);
    }

    // saves a new review after checking the form
    // a user can only write one review per guide
    async addReview(req: express.Request, res: express.Response) {
        const guide = await new GuideModel().findById(req.params.id);
        if (!guide) {
            res.status(404).render("guideNotFound");
            return;
        }

        const { errors, inputs } = this._checkReview(req);
        const reviewModel = new ReviewModel();
        if (await reviewModel.hasReviewed(guide.id, req.session.userId!)) {
            errors.set("reviewError", "You already wrote a review for this guide. You can edit it instead.");
        }

        if (errors.size > 0) {
            await this._showGuidePage(req, res, guide, errors, inputs);
            return;
        }

        await reviewModel.create({
            guideId: guide.id,
            authorId: req.session.userId!,
            rating: Number(inputs.get("rating")),
            content: inputs.get("content")!
        });
        res.redirect(`/guides/${guide.id}`);
    }

    // changes the rating and the text of a review after checking the form
    // only the author of the review can edit it
    async editReview(req: express.Request, res: express.Response) {
        const guide = await new GuideModel().findById(req.params.id);
        const reviewModel = new ReviewModel();
        const review = await reviewModel.findById(req.params.reviewId);
        if (!guide || !review || review.guideId !== guide.id) {
            res.status(404).render("guideNotFound");
            return;
        }

        if (review.authorId !== req.session.userId) {
            res.status(403).send("You can only edit your own reviews.");
            return;
        }

        const { errors, inputs } = this._checkReview(req);
        if (errors.size > 0) {
            await this._showGuidePage(req, res, guide, errors, inputs);
            return;
        }

        await reviewModel.update(review.id, Number(inputs.get("rating")), inputs.get("content")!);
        res.redirect(`/guides/${guide.id}`);
    }

    // deletes a review and its replies
    // only the author of the review can delete it
    async deleteReview(req: express.Request, res: express.Response) {
        const reviewModel = new ReviewModel();
        const review = await reviewModel.findById(req.params.reviewId);
        if (!review || review.guideId !== req.params.id) {
            res.status(404).render("guideNotFound");
            return;
        }

        if (review.authorId !== req.session.userId) {
            res.status(403).send("You can only delete your own reviews.");
            return;
        }

        await reviewModel.delete(review.id);
        res.redirect(`/guides/${req.params.id}`);
    }

    // adds a reply under a review after checking that it is not empty
    async addReply(req: express.Request, res: express.Response) {
        const guide = await new GuideModel().findById(req.params.id);
        const reviewModel = new ReviewModel();
        const review = await reviewModel.findById(req.params.reviewId);
        if (!guide || !review || review.guideId !== guide.id) {
            res.status(404).render("guideNotFound");
            return;
        }

        const errors = new Map<string, string>();
        const inputs = new Map<string, string>();
        const content: string = req.body.content;
        if (!this._isGiven(content)) {
            errors.set("replyError", "Please write a reply.");
        } else if (content.trim().length > 1000) {
            errors.set("replyError", "Your reply can be at most 1000 characters.");
        }

        if (errors.size > 0) {
            inputs.set("replyReviewId", review.id);
            await this._showGuidePage(req, res, guide, errors, inputs);
            return;
        }

        await reviewModel.addReply(review.id, req.session.userId!, content.trim());
        res.redirect(`/guides/${guide.id}`);
    }

    // checks the rating and the comment of a review form
    // gives back the errors and the values that were correct
    private _checkReview(req: express.Request) {
        const errors = new Map<string, string>();
        const inputs = new Map<string, string>();

        const rating = Number(req.body.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            errors.set("ratingError", "Please choose a rating from 1 to 5.");
        } else {
            inputs.set("rating", String(rating));
        }

        const content: string = req.body.content;
        if (!this._isGiven(content)) {
            errors.set("contentError", "Please write a comment.");
        } else if (content.trim().length > 1000) {
            errors.set("contentError", "Your comment can be at most 1000 characters.");
        } else {
            inputs.set("content", content.trim());
        }

        return { errors, inputs };
    }

    // checks all the fields of the guide form
    // gives back the errors and the values that were correct
    private _checkGuide(req: express.Request) {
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
            inputs.set("durationMinutes", String(duration));
        }

        return { errors, inputs };
    }

    // loads the reviews of a guide and shows the guide page
    // errors and inputs are empty unless a review or reply form was wrong
    private async _showGuidePage(req: express.Request, res: express.Response, guide: Guide,
        errors: Map<string, string>, inputs: Map<string, string>) {
        const reviewModel = new ReviewModel();
        const reviews = await reviewModel.findByGuide(guide.id);
        const summary = await reviewModel.getSummary(guide.id);
        const userId = req.session.userId;

        let alreadyReviewed = false;
        if (userId) {
            alreadyReviewed = await reviewModel.hasReviewed(guide.id, userId);
        }

        const editOpen = errors.has("ratingError") || errors.has("contentError");

        let status = 200;
        if (errors.size > 0) {
            status = 400;
        }

        res.status(status).render("guideDetail", {
            guide,
            reviews,
            summary,
            userId,
            alreadyReviewed,
            editOpen,
            reviewErrors: errors,
            reviewInputs: inputs
        });
    }
    
    // checks if a text is filled in and not only spaces
    private _isGiven(param: string): boolean {
        return typeof param === "string" && param.trim().length > 0;
    }
}