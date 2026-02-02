import { Request, Response } from "express";
import { asyncHandler } from "@/common/utils/async-handler";
import axios from "axios";

export class DebugController {
  checkEnv = asyncHandler(async (_req: Request, res: Response) => {
    const hasToken = !!process.env.TODOIST_API_TOKEN;
    const tokenLength = process.env.TODOIST_API_TOKEN?.length || 0;
    
    res.json({
      DATABASE_URL_SET: !!process.env.DATABASE_URL,
      TODOIST_API_TOKEN_SET: hasToken,
      TODOIST_API_TOKEN_LENGTH: tokenLength,
      TOKEN_FIRST_10: process.env.TODOIST_API_TOKEN?.substring(0, 10),
    });
  });

  testTodoist = asyncHandler(async (_req: Request, res: Response) => {
    try {
      const response = await axios.get("https://api.todoist.com/rest/v2/tasks", {
        headers: {
          Authorization: `Bearer ${process.env.TODOIST_API_TOKEN}`,
        },
      });
      
      res.json({
        success: true,
        message: "Todoist API works!",
        taskCount: response.data.length,
        tasks: response.data,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message,
        status: error?.response?.status,
        data: error?.response?.data,
      });
    }
  });
}
