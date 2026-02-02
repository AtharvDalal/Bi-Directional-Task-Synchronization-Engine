import { Request, Response } from "express";
import { SyncService } from "@/services/sync.service";
import { asyncHandler } from "@/common/utils/async-handler";
import { getStringParam } from "@/api/v1/utils/param.util";

export class SyncController {
  private readonly syncService = new SyncService();

  /**
   * POST /api/v1/sync/from-todoist
   * Pull all tasks from Todoist to local database
   */
  syncFromTodoist = asyncHandler(async (_req: Request, res: Response) => {
    const result = await this.syncService.syncFromTodoist();
    res.json({
      message: "Sync from Todoist completed",
      ...result,
    });
  });

  /**
   * POST /api/v1/sync/to-todoist
   * Push all pending local tasks to Todoist
   */
  syncToTodoist = asyncHandler(async (_req: Request, res: Response) => {
    const result = await this.syncService.syncToTodoist();
    res.json({
      message: "Sync to Todoist completed",
      ...result,
    });
  });

  /**
   * POST /api/v1/sync/retry-failed
   * Retry all failed syncs
   */
  retryFailed = asyncHandler(async (_req: Request, res: Response) => {
    const result = await this.syncService.retryFailedSyncs();
    res.json({
      message: "Retry completed",
      ...result,
    });
  });

  /**
   * GET /api/v1/sync/conflicts
   * Detect conflicts between local and Todoist
   */
  detectConflicts = asyncHandler(async (_req: Request, res: Response) => {
    const conflicts = await this.syncService.detectConflicts();
    res.json({
      conflicts,
      count: conflicts.length,
    });
  });

  /**
   * POST /api/v1/sync/resolve/:id
   * Resolve a conflict for a specific task
   * Body: { strategy: "local" | "external" }
   */
  resolveConflict = asyncHandler(async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "id");
    const { strategy } = req.body;

    if (!strategy || !["local", "external"].includes(strategy)) {
      res.status(400).json({
        error: 'Invalid strategy. Must be "local" or "external"',
      });
      return;
    }

    const result = await this.syncService.resolveConflict(id, strategy);
    res.json({
      message: `Conflict resolved using ${strategy} version`,
      ...result,
    });
  });

  /**
   * GET /api/v1/sync/status
   * Get overall sync status
   */
  getStatus = asyncHandler(async (_req: Request, res: Response) => {
    const status = await this.syncService.getSyncStatus();
    res.json(status);
  });
}
