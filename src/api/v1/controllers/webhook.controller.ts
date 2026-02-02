import { Request, Response } from "express";
import { SyncService } from "@/services/sync.service";
import { asyncHandler } from "@/common/utils/async-handler";
import crypto from "crypto";

export class WebhookController {
  private readonly syncService = new SyncService();

  /**
   * POST /api/v1/webhooks/todoist
   * Handle incoming webhooks from Todoist
   */
  handleTodoistWebhook = asyncHandler(async (req: Request, res: Response) => {
   

    console.log("Signature verification is disabled");
    

    const { event_name, event_data } = req.body;

      console.log(`Event: ${event_name}`);
      console.log(`Data:`, event_data);

    try {
      switch (event_name) {
        case "item:added":
          console.log("Task added in Todoist");
          await this.syncService.syncSingleTaskFromTodoist(event_data.id);
          break;

        case "item:updated":
          console.log("Task updated in Todoist");
          await this.syncService.syncSingleTaskFromTodoist(event_data.id);
          break;

        case "item:completed":
          console.log("Task completed in Todoist");
          await this.syncService.syncSingleTaskFromTodoist(event_data.id);
          break;

        case "item:uncompleted":
          console.log("Task uncompleted in Todoist");
          await this.syncService.syncSingleTaskFromTodoist(event_data.id);
          break;

        case "item:deleted":
          console.log("Task deleted in Todoist");
          await this.syncService.deleteTaskByExternalId(event_data.id);
          break;

        default:
          console.log(`Unhandled event: ${event_name}`);
      }

      // Always respond with 200 OK to Todoist
      res.status(200).json({
        success: true,
        message: `Processed ${event_name}`,
      });
    } catch (error: any) {
      console.error("Webhook processing error:", error.message);
      res.status(200).json({
        success: false,
        error: error.message,
      });
    }
  });


  private verifyWebhookSignature(req: Request): boolean {
    const signature = req.headers["x-todoist-hmac-sha256"] as string;
    const webhookSecret = process.env.TODOIST_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.warn("No TODOIST_WEBHOOK_SECRET set - skipping verification");
      return true;
    }

    if (!signature) {
      console.error(" No signature header found");
      return false;
    }

    try {
      const payload = JSON.stringify(req.body);
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(payload)
        .digest("base64");

      const isValid = signature === expectedSignature;
      
      if (!isValid) {
        console.error("Signature mismatch!");
        console.error("Expected:", expectedSignature);
        console.error("Received:", signature);
      }

      return isValid;
    } catch (error) {
      console.error("Signature verification error:", error);
      return false;
    }
  }

  /**
   * GET /api/v1/webhooks/test
   * Test endpoint to verify webhook is reachable
   */
  testWebhook = asyncHandler(async (_req: Request, res: Response) => {
    res.json({
      message: "Webhook endpoint is working!",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
    });
  });
}
