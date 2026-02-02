import { prisma } from "@/prisma/client";
import { TodoistService } from "@/integrations/todoist/todoist.service";
import fs from "fs";
import path from "path";

const logFile = "/Users/atharvdalal/IdeaProjects/Assigment/task-service-debug.log";
function debugLog(msg: string, data?: any) {
  try {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${msg} ${data ? JSON.stringify(data, null, 2) : ""}\n`;
    fs.appendFileSync(logFile, logMessage);
    console.error(msg, data);
    process.stderr.write(`[DEBUG] ${logMessage}`);
  } catch (e) {
    console.error("Failed to write log:", e);
  }
}



export class TaskService {
  private readonly todoistService = new TodoistService();

  async createTask(data: {
    title: string;
    description?: string;
  }) {
    debugLog("TaskService.createTask called", data);
    
    // 1️⃣ Always create locally first
    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        syncStatus: "PENDING",
        lastLocalUpdateAt: new Date(),
      },
    });

    debugLog("Task created in DB", { id: task.id });

    try {
      debugLog(" Attempting to sync to Todoist...");
      debugLog("Token check", { hasToken: !!process.env.TODOIST_API_TOKEN, length: process.env.TODOIST_API_TOKEN?.length });
      
      const externalTask = await this.todoistService.createTask({
        content: task.title,
        description: task.description ?? undefined,
      });
      
      debugLog("Todoist created task", { externalId: externalTask.id });
      
      // Update local task with external ID
      const updatedTask = await prisma.task.update({
        where: { id: task.id },
        data: {
          externalTaskId: externalTask.id,
          syncStatus: "SYNCED",
          lastSyncedAt: new Date(),
        },
      });
      
      debugLog("Local task marked as SYNCED");
      return updatedTask;
      
    } catch (error: any) {
      debugLog("Todoist sync FAILED!");
      debugLog("Error type:", error.constructor.name);
      debugLog("Error message:", error.message);
      debugLog("Error status:", error?.response?.status);
      debugLog("Error data:", error?.response?.data);
      debugLog("Full error:", {
        name: error.name,
        message: error.message,
        stack: error.stack?.split('\n').slice(0, 5),
        response: error?.response ? {
          status: error.response.status,
          statusText: error.response.statusText,
          data: error.response.data
        } : null
      });
      
      await prisma.task.update({
        where: { id: task.id },
        data: { syncStatus: "FAILED" },
      });
      
      return task; 
    }
  }


  async getAllTasks() {
    return prisma.task.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  async getTaskById(id: string) {
    return prisma.task.findUnique({
      where: { id },
    });
  }

  async updateTask(
    id: string,
    data: {
      title?: string;
      description?: string;
      completed?: boolean;
    }
  ) {
    const currentTask = await prisma.task.findUnique({ where: { id } });
    
    if (!currentTask) {
      throw new Error(`Task not found: ${id}`);
    }
    
    // 1️⃣ Update locally
    const task = await prisma.task.update({
      where: { id },
      data: {
        ...data,
        syncStatus: "PENDING",
        lastLocalUpdateAt: new Date(),
      },
    });

    if (task.externalTaskId) {
      try {
        if (data.completed !== undefined) {
          if (data.completed && !currentTask.completed) {
            console.log(`Closing task in Todoist: ${task.externalTaskId}`);
            await this.todoistService.closeTask(task.externalTaskId);
          } else if (!data.completed && currentTask.completed) {
            console.log(`Reopening task in Todoist: ${task.externalTaskId}`);
            await this.todoistService.reopenTask(task.externalTaskId);
          }
        }

        if (data.title !== undefined || data.description !== undefined) {
          console.log(`Updating task content in Todoist: ${task.externalTaskId}`);
          await this.todoistService.updateTask(task.externalTaskId, {
            content: task.title,
            description: task.description ?? undefined,
          });
        }

        await prisma.task.update({
          where: { id },
          data: {
            syncStatus: "SYNCED",
            lastSyncedAt: new Date(),
          },
        });
        
        console.log(`Sync completed successfully`);
      } catch (error: any) {
        console.error("Sync failed:", error.message);
        await prisma.task.update({
          where: { id },
          data: {
            syncStatus: "FAILED",
          },
        });
      }
    }

    return task;
  }


  async deleteTask(id: string) {
    const task = await prisma.task.findUnique({ where: { id } });

    if (!task) {
      console.log(`Task not found: ${id}`);
      return;
    }

    console.log(`Deleting task locally: ${task.title} (${task.id})`);
    console.log(`External ID: ${task.externalTaskId || "NONE"}`);

    if (task.externalTaskId) {
      try {
        console.log(`Deleting from Todoist: ${task.externalTaskId}`);
        await this.todoistService.deleteTask(task.externalTaskId);
        console.log(`Deleted from Todoist successfully`);
      } catch (error: any) {
        console.error(`Failed to delete from Todoist:`, error.message);
      }
    }

    await prisma.task.delete({ where: { id } });
    console.log(`Deleted from local DB successfully`);
  }
}
