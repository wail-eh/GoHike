import * as express from 'express';
import { BaseController } from "./controllers/base.controller";
import { UserController } from "./controllers/user.controller";
import { GuideController } from "./controllers/guide.controller";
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
        this.app.use(express.urlencoded({ extended: true }));
        
        // make the files in static folder accessible
        this.app.use(express.static(path.join(__dirname, "../static")));

        // we display the home.ejs page when someone visits the homepage instead of index.html
        this.app.get('/', (req, res) => res.render('home'));
    }

    public listen() {
        this.app.listen(this.port, () => {
            console.log(`App listening on http://localhost:${this.port}`);
        });
    }

}
export default new App();
