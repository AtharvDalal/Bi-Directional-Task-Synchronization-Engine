import fs from "fs";
import path from "path";

const logFile = path.join(__dirname, "../../debug.log");

export function log(message: string, data?: any) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] ${message} ${data ? JSON.stringify(data, null, 2) : ""}\n`;
  
  fs.appendFileSync(logFile, logMessage);
  
  console.log(message, data);
  console.error(message, data);
  process.stdout.write(logMessage);
  process.stderr.write(logMessage);
}
