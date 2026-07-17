import { Log } from "../../db/models.js";

export async function createLog(userId: string, action: string, details?: any) {
  try {
    await Log.create({
      _id: "log_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      userId,
      action,
      details: details ? JSON.stringify(details) : null,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Failed to write log:", error);
  }
}
