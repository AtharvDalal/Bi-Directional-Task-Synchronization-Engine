import dotenv from "dotenv";
dotenv.config();

import express from "express";
import v1Routes from "./api/v1";
import { globalErrorHandler } from "@/common/middlewares/error.middleware";

const app = express();
app.use(express.json());


app.use("/api/v1", v1Routes);
app.use(globalErrorHandler);


app.get("/health", (_, res) => {
  res.json({ status: "OK" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
