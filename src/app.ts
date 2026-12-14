import * as express from 'express';
import * as session from 'express-session';
import { BaseController } from "./controllers/base.controller";
import { UserController } from "./controllers/user.controller";
import { GuideController } from "./controllers/guide.controller";
import { ApiController } from "./controllers/api.controller";
import { GuideModel } from "./models";
import * as path from 'path';

export class App {
    app: express.Application;
    port: number = 5555;
    controllers: Map<string, BaseController> = new Map();
    path: string = "";

    constructor() {
        this.app = express();

        this._initializeMiddleware();
        this._initializeControllers();
        this.listen();
    }

    private _initializeControllers(): void {
        // Add new controllers here
        this.addController(new UserController());
        this.addController(new GuideController());
        this.addController(new ApiController());

        // We link the router of each controller to our server
        this.controllers.forEach(controller => {
            this.app.use(`${this.path}${controller.path}`, controller.router);
        });
    }

    public addController(controller: BaseController): void {
        this.controllers.set(controller.constructor.name, controller);
    }

    private _initializeMiddleware(): void {
        this.app.set('view engine', 'ejs'); // use EJS for templates

        // this middleware is largely based on https://expressjs.com/en/resources/middleware/session

        // first we check if the SESSION_SECRET var in .env is set 
        if (!process.env.SESSION_SECRET) {
            throw new Error('Set SESSION_SECRET in your .env file before starting the app.');
        }
        // then we set up the session middleware
        // we keep the session on the server, the browser only receives a session ID (sid)
        this.app.use(session({
            name: 'gohike.sid',
            secret: process.env.SESSION_SECRET, // sign the sid for security
            resave: false, // don't save session if unmodified
            saveUninitialized: false, // don't create session until something is stored
            cookie: {
                // the sameSite controls when a cookie is sent
                // 'lax' means the cookie is sent on same-site requests 
                // but also when following a link from another website.
                // setting it to 'strict' would mean the cookie is only sent on same-site requests
                sameSite: 'lax', 
                // secure = true means cookies are only sent over HTTPS
                // we only set secure to true in production because while developing we use HTTP for localhost
                // see: https://expressjs.com/en/advanced/best-practice-performance/#set-node_env-to-production
                secure: process.env.NODE_ENV === 'production'
            }
        }));
        this.app.use(express.urlencoded({ extended: true }));
        
        // make the files in static folder accessible
        this.app.use(express.static(path.join(__dirname, "../static")));

        // we make the login state available to EJS pages so that we can show the session state
        this.app.use((req, res, next) => {
            res.locals.loggedIn = (req.session.userId !== undefined);
            res.locals.currentPath = req.path;
            next();
        });

        // the home page shows the 3 newest guides
        this.app.get('/', (req, res, next) => {
            new GuideModel().findLatest(3)
                .then(guides => res.render('home', { guides }))
                .catch(next);
        });
    }

    public listen() {
        this.app.listen(this.port, () => {
            console.log(`App listening on http://localhost:${this.port}`);
        });
    }

}
export default new App();
