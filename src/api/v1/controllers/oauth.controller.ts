import { Request, Response } from "express";
import { asyncHandler } from "@/common/utils/async-handler";
import axios from "axios";

export class OAuthController {
  /**
   * GET /api/v1/oauth/authorize
   * Redirect user to Todoist OAuth page
   */
  authorize = asyncHandler(async (req: Request, res: Response) => {
    const clientId = process.env.TODOIST_CLIENT_ID;
    const redirectUri = process.env.TODOIST_REDIRECT_URI;
    const state = Math.random().toString(36).substring(7);

    if (!clientId || !redirectUri) {
      res.status(500).json({
        error: "OAuth not configured. Set TODOIST_CLIENT_ID and TODOIST_REDIRECT_URI in .env",
      });
      return;
    }

    const authUrl = `https://todoist.com/oauth/authorize?client_id=${clientId}&scope=data:read_write&state=${state}`;

   

    res.json({
      message: "Visit this URL to authorize the app",
      authUrl,
      redirectUri,
    });
  });

  /**
   * GET /api/v1/oauth/callback
   * Handle OAuth callback from Todoist
   */
  callback = asyncHandler(async (req: Request, res: Response) => {
    const { code, state } = req.query;

    if (!code) {
      res.status(400).json({ error: "No authorization code provided" });
      return;
    }



    try {

      const tokenResponse = await axios.post(
        "https://todoist.com/oauth/access_token",
        {
          client_id: process.env.TODOIST_CLIENT_ID,
          client_secret: process.env.TODOIST_CLIENT_SECRET,
          code: code,
        }
      );

      const { access_token } = tokenResponse.data;


      res.send(`
        <html>
          <head>
            <title>OAuth Success</title>
            <style>
              body {
                font-family: Arial, sans-serif;
                max-width: 600px;
                margin: 50px auto;
                padding: 20px;
                background: #f5f5f5;
              }
              .success {
                background: #4CAF50;
                color: white;
                padding: 20px;
                border-radius: 5px;
                margin-bottom: 20px;
              }
              .token {
                background: #fff;
                padding: 15px;
                border-radius: 5px;
                border: 1px solid #ddd;
                word-break: break-all;
                margin: 10px 0;
              }
              .info {
                background: #2196F3;
                color: white;
                padding: 15px;
                border-radius: 5px;
                margin-top: 20px;
              }
            </style>
          </head>
          <body>
            <div class="success">
              <h2>✅ OAuth Authorization Successful!</h2>
              <p>Your app is now authorized to access Todoist.</p>
            </div>
            
            <h3>Access Token:</h3>
            <div class="token">
              <code>${access_token}</code>
            </div>
            
            <div class="info">
              <h3>Next Steps:</h3>
              <ol>
                <li>You can now register webhooks in the Todoist developer console</li>
                <li>Your app is authorized and ready to use</li>
                <li>Close this window and return to the developer console</li>
              </ol>
            </div>
          </body>
        </html>
      `);
    } catch (error: any) {
      res.status(500).json({
        error: "Failed to exchange code for token",
        details: error.response?.data || error.message,
      });
    }
  });

  /**
   * GET /api/v1/oauth/test
   * Test endpoint
   */
  test = asyncHandler(async (_req: Request, res: Response) => {
    res.json({
      message: "OAuth endpoints are working",
      clientId: process.env.TODOIST_CLIENT_ID ? "SET" : "NOT SET",
      clientSecret: process.env.TODOIST_CLIENT_SECRET ? "SET" : "NOT SET",
      redirectUri: process.env.TODOIST_REDIRECT_URI || "NOT SET",
    });
  });
}
