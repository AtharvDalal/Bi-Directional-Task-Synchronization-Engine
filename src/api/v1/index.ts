import { Router } from "express";
import taskRoutes from "./routes/task.routes";
import syncRoutes from "./routes/sync.routes";
import debugRoutes from "./routes/debug.routes";
import webhookRoutes from "./routes/webhook.routes";
import oauthRoutes from "./routes/oauth.routes";

const router = Router();


router.use("/tasks", taskRoutes);
router.use("/sync", syncRoutes);
router.use("/webhooks", webhookRoutes);
router.use("/oauth", oauthRoutes);
router.use("/debug", debugRoutes);

export default router;
