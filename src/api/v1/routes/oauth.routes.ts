import { Router } from "express";
import { OAuthController } from "../controllers/oauth.controller";

const router = Router();
const controller = new OAuthController();



router.get("/test", controller.test);

router.get("/authorize", controller.authorize);
router.get("/callback", controller.callback);

export default router;
