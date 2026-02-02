import { Router } from "express";
import { DebugController } from "../controllers/debug.controller";

const router = Router();
const controller = new DebugController();

router.get("/env", controller.checkEnv);
router.get("/test-todoist", controller.testTodoist);

export default router;
