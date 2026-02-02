import { Router } from "express";
import { SyncController } from "../controllers/sync.controller";

const router = Router();
const controller = new SyncController();



router.post("/from-todoist", controller.syncFromTodoist);
router.post("/to-todoist", controller.syncToTodoist);
router.post("/retry-failed", controller.retryFailed);

router.get("/conflicts", controller.detectConflicts);
router.post("/resolve/:id", controller.resolveConflict);

router.get("/status", controller.getStatus);

export default router;
