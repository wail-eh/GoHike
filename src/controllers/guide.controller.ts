import * as express from 'express';
import { GuideModel } from '../models';
import { BaseController } from './base.controller';
import { requireLogin } from '../middleware/requireLogin';
import { InvalidGpxError, parseGpx } from '../routes/gpx';
import { getHikingRoute, OpenRouteServiceError } from '../routes/openrouteservice';
import { parseGuideRoute } from '../routes/guide-route';

declare module 'express-session' {
    interface SessionData {
        createdGuideId?: string;
    }
}

export class GuideController extends BaseController {

    constructor() {
        super("/guides");
    }

    initializeRoutes() {
        this.router.get("", (req, res, next) => {
            this.list(req, res).catch(next);
        });
        this.router.get("/create", requireLogin, this.createGet.bind(this));
        // the route can contain a whole GPX track, so the create form needs more room than the user forms
        this.router.post("/create", requireLogin,
            express.urlencoded({ extended: false, limit: "15mb" }),
            (req, res, next) => {
                this.createPost(req, res).catch(next);
            }
        );
        this.router.post("/routes/gpx", requireLogin,
            express.raw({ type: "application/gpx+xml", limit: "10mb" }),
            this.parseGpxPost.bind(this)
        );
        this.router.post("/routes/openrouteservice", requireLogin,
            express.json({ limit: "10kb" }),
            this.handleRouteJsonError,
            (req: express.Request, res: express.Response, next: express.NextFunction) => {
                this.calculateRoutePost(req, res).catch(next);
            }
        );
        this.router.get("/:id", (req, res, next) => {
            this.detail(req, res).catch(next);
        });
    }

    /** Validate a selected GPX file and return its route geometry. */
    private parseGpxPost(req: express.Request, res: express.Response, next: express.NextFunction) {
        const file = req.body;

        // we check that it actually has file bytes before trying to parse it, because express.raw() could give an empty buffer
        if (!Buffer.isBuffer(file) || file.length === 0) {
            res.status(400).json({ error: "Please choose a GPX file." });
            return;
        }

        // then we try to parse it and if it fails we return a 400 error with the message from the InvalidGpxError
        try {
            res.json({ route: parseGpx(req.body) });
        } catch (error) {
            if (error instanceof InvalidGpxError) {
                res.status(400).json({ error: error.message });
                return;
            }
            next(error);
        }
    }

    /** Return errors when the route request body cannot be parsed. */
    private handleRouteJsonError(error: { type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) {
        if (error.type === 'entity.parse.failed') {
            res.status(400).json({ error: "Send route points in a valid JSON object." });
            return;
        }
        if (error.type === 'entity.too.large') {
            res.status(413).json({ error: "The route request is too large." });
            return;
        }
        next(error);
    }

    /** Calculate a hiking route from the points chosen on the map. */
    private async calculateRoutePost(req: express.Request, res: express.Response) {
        try {
            const route = await getHikingRoute(req.body?.coordinates);
            res.json({ route });
        } catch (error) {
            if (error instanceof OpenRouteServiceError) {
                res.status(error.status).json({ error: error.message });
                return;
            }
            throw error;
        }
    }

    async list(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guides = await guideModel.findAll();
        res.render("guideList", { guides });
    }

    async detail(req: express.Request, res: express.Response) {
        const guideModel = new GuideModel();
        const guide = await guideModel.findById(req.params.id);
        if (!guide) {
            res.status(404).render("guideNotFound");
            return;
        }
        let clearDraftUserId: string | undefined;
        if (req.session.createdGuideId === guide.id && req.session.userId === guide.authorId) {
            // tell the browser to clear its draft on the first visit after creating this guide
            clearDraftUserId = req.session.userId;
            delete req.session.createdGuideId;
            res.set("Cache-Control", "no-store");
        }

        res.render("guideDetail", { guide, clearDraftUserId });
    }

    createGet(req: express.Request, res: express.Response) {
        res.render("createGuide", {
            errors: new Map(),
            inputs: new Map(),
            draftUserId: req.session.userId
        });
    }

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

        // check the preview again because the route comes from a form field the browser can change
        const route = parseGuideRoute(req.body.route);
        if (!route) {
            errors.set("routeError", "Add a valid route by choosing map points or uploading a GPX file.");
        }

        if (errors.size > 0 || !route) {
            // keep a valid preview if the user still needs to fix another field
            if (route) {
                inputs.set("route", JSON.stringify(route));
            }
            res.status(400).render("createGuide", { errors, inputs, draftUserId: req.session.userId });
            return;
        }

        const guideModel = new GuideModel();
        const id = await guideModel.create({
            authorId: req.session.userId!,
            title: inputs.get("title")!,
            description: inputs.get("description")!,
            location: inputs.get("location")!,
            difficulty: inputs.get("difficulty")!,
            durationMinutes: duration,
            route
        });

        req.session.createdGuideId = id;
        res.redirect(`/guides/${id}`);
    }

    private _isGiven(param: string): boolean {
        return typeof param === "string" && param.trim().length > 0;
    }
}
