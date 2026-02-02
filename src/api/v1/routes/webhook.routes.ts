import { Router } from "express";
import { WebhookController } from "../controllers/webhook.controller";

const router = Router();
const controller = new WebhookController();



router.get("/test", controller.testWebhook);

router.post("/todoist", controller.handleTodoistWebhook);

export default router;
