import { prisma } from "@/prisma/client";
import { TodoistService } from "@/integrations/todoist/todoist.service";

export class SyncService {
  private readonly todoistService = new TodoistService();
  
  private readonly processingLocks = new Map<string, Promise<any>>();


  async syncFromTodoist() {
    console.log("Starting bulk sync from Todoist...");
    
    try {
      const externalTasks = await this.todoistService.getTasks();
      console.log(`Fetched ${externalTasks.length} tasks from Todoist`);

      let created = 0;
      let updated = 0;
      let skipped = 0;

      for (const externalTask of externalTasks) {
        try {
          const existingTask = await prisma.task.findUnique({
            where: { externalTaskId: externalTask.id },
          });

          const externalUpdatedAt = new Date(externalTask.updated_at || externalTask.created_at);

          if (existingTask) {
            if (!existingTask.lastExternalUpdateAt || externalUpdatedAt > existingTask.lastExternalUpdateAt) {
              await prisma.task.update({
                where: { id: existingTask.id },
                data: {
                  title: externalTask.content,
                  description: externalTask.description || null,
                  completed: externalTask.is_completed,
                  lastExternalUpdateAt: externalUpdatedAt,
                  lastSyncedAt: new Date(),
                  syncStatus: "SYNCED",
                },
              });
              updated++;
              console.log(`Updated task: ${externalTask.content}`);
            } else {
              skipped++;
            }
          } else {
            await prisma.task.create({
              data: {
                title: externalTask.content,
                description: externalTask.description || null,
                completed: externalTask.is_completed,
                externalTaskId: externalTask.id,
                lastExternalUpdateAt: externalUpdatedAt,
                lastSyncedAt: new Date(),
                syncStatus: "SYNCED",
              },
            });
            created++;
            console.log(`Created task: ${externalTask.content}`);
          }
        } catch (error) {
          console.error(`Error syncing task ${externalTask.id}:`, error);
        }
      }

      console.log(`Sync complete: ${created} created, ${updated} updated, ${skipped} skipped`);
      
      return {
        success: true,
        created,
        updated,
        skipped,
        total: externalTasks.length,
      };
    } catch (error: any) {
      console.error("Bulk sync failed:", error.message);
      throw error;
    }
  }

 
  async syncToTodoist() {
    console.log("Starting sync to Todoist...");

    const pendingTasks = await prisma.task.findMany({
      where: { syncStatus: "PENDING" },
    });

    console.log(`Found ${pendingTasks.length} pending tasks to sync`);

    let synced = 0;
    let failed = 0;

    for (const task of pendingTasks) {
      try {
        if (!task.externalTaskId) {
          const externalTask = await this.todoistService.createTask({
            content: task.title,
            description: task.description ?? undefined,
          });

          await prisma.task.update({
            where: { id: task.id },
            data: {
              externalTaskId: externalTask.id,
              syncStatus: "SYNCED",
              lastSyncedAt: new Date(),
            },
          });
        } else {
          await this.todoistService.updateTask(task.externalTaskId, {
            content: task.title,
            description: task.description ?? undefined,
          });

          if (task.completed) {
            await this.todoistService.closeTask(task.externalTaskId);
          }

          await prisma.task.update({
            where: { id: task.id },
            data: {
              syncStatus: "SYNCED",
              lastSyncedAt: new Date(),
            },
          });
        }

        synced++;
        console.log(`Synced: ${task.title}`);
      } catch (error) {
        console.error(`Failed to sync task ${task.id}:`, error);
        
        await prisma.task.update({
          where: { id: task.id },
          data: { syncStatus: "FAILED" },
        });
        
        failed++;
      }
    }

    console.log(`Sync to Todoist complete: ${synced} synced, ${failed} failed`);

    return {
      success: true,
      synced,
      failed,
      total: pendingTasks.length,
    };
  }

  async retryFailedSyncs() {
    console.log("Retrying failed syncs...");

    const failedTasks = await prisma.task.findMany({
      where: { syncStatus: "FAILED" },
    });

    console.log(`Found ${failedTasks.length} failed tasks to retry`);

    await prisma.task.updateMany({
      where: { syncStatus: "FAILED" },
      data: { syncStatus: "PENDING" },
    });


    return this.syncToTodoist();
  }

 
  async detectConflicts() {
    const tasks = await prisma.task.findMany({
      where: {
        externalTaskId: { not: null },
        syncStatus: "SYNCED",
      },
    });

    const conflicts = [];

    for (const task of tasks) {
      if (!task.externalTaskId) continue;

      try {
        const externalTask = await this.todoistService.getTask(task.externalTaskId);
        const externalUpdatedAt = new Date(externalTask.updated_at || externalTask.created_at);

        const localUpdatedSinceSync = task.lastSyncedAt && task.lastLocalUpdateAt > task.lastSyncedAt;
        const externalUpdatedSinceSync = task.lastSyncedAt && externalUpdatedAt > task.lastSyncedAt;

        if (localUpdatedSinceSync && externalUpdatedSinceSync) {
          await prisma.task.update({
            where: { id: task.id },
            data: {
              syncStatus: "CONFLICT",
              lastExternalUpdateAt: externalUpdatedAt,
            },
          });

          conflicts.push({
            taskId: task.id,
            title: task.title,
            localUpdate: task.lastLocalUpdateAt,
            externalUpdate: externalUpdatedAt,
          });

          console.log(`Conflict detected for task: ${task.title}`);
        }
      } catch (error) {
        console.error(`Error checking task ${task.id}:`, error);
      }
    }

    return conflicts;
  }



  async resolveConflict(taskId: string, strategy: "local" | "external") {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task || !task.externalTaskId) {
      throw new Error("Task not found or not linked to external task");
    }

    if (strategy === "local") {
      await this.todoistService.updateTask(task.externalTaskId, {
        content: task.title,
        description: task.description ?? undefined,
      });

      if (task.completed) {
        await this.todoistService.closeTask(task.externalTaskId);
      }

      await prisma.task.update({
        where: { id: taskId },
        data: {
          syncStatus: "SYNCED",
          lastSyncedAt: new Date(),
        },
      });

      console.log(`Resolved conflict using local version: ${task.title}`);
    } else {
      // Pull external changes to local
      const externalTask = await this.todoistService.getTask(task.externalTaskId);

      await prisma.task.update({
        where: { id: taskId },
        data: {
          title: externalTask.content,
          description: externalTask.description || null,
          completed: externalTask.is_completed,
          lastExternalUpdateAt: new Date(externalTask.updated_at || externalTask.created_at),
          syncStatus: "SYNCED",
          lastSyncedAt: new Date(),
        },
      });

      console.log(`Resolved conflict using external version: ${task.title}`);
    }

    return { success: true, strategy };
  }


  async getSyncStatus() {
    const [total, synced, pending, failed, conflicts] = await Promise.all([
      prisma.task.count(),
      prisma.task.count({ where: { syncStatus: "SYNCED" } }),
      prisma.task.count({ where: { syncStatus: "PENDING" } }),
      prisma.task.count({ where: { syncStatus: "FAILED" } }),
      prisma.task.count({ where: { syncStatus: "CONFLICT" } }),
    ]);

    return {
      total,
      synced,
      pending,
      failed,
      conflicts,
      healthStatus: failed === 0 && conflicts === 0 ? "healthy" : "needs_attention",
    };
  }

  /**
   * Sync a single task from Todoist (for webhooks)
   * @param externalTaskId - Todoist task ID
   */
  async syncSingleTaskFromTodoist(externalTaskId: string) {
    // CHECK IF ALREADY PROCESSING THIS TASK
    if (this.processingLocks.has(externalTaskId)) {
      console.log(`Task ${externalTaskId} is already being processed, waiting...`);
      await this.processingLocks.get(externalTaskId);
      console.log(`revious processing completed, skipping duplicate webhook`);
      return { success: true, action: "skipped_duplicate", taskId: externalTaskId };
    }

    const lockPromise = this._doSyncSingleTask(externalTaskId);
    this.processingLocks.set(externalTaskId, lockPromise);

    try {
      const result = await lockPromise;
      return result;
    } finally {
      this.processingLocks.delete(externalTaskId);
    }
  }

 
  private async _doSyncSingleTask(externalTaskId: string) {
    console.log(`Syncing single task from Todoist: ${externalTaskId}`);

    const maxAttempts = 3;
    let lastError: any = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const externalTask = await this.todoistService.getTask(externalTaskId);
        console.log(`Fetched task from Todoist: ${externalTask.content}`);
        console.log(`Webhook ID: ${externalTaskId}, API returned ID: ${externalTask.id}`);
        
        const taskIdToUse = externalTaskId; 

        const externalUpdatedAt = new Date(
          externalTask.updated_at || externalTask.created_at
        );

      const existingTask = await prisma.task.findFirst({
        where: { externalTaskId: taskIdToUse },
      });

      let task;

      if (existingTask) {
        console.log(`Updating existing task: ${existingTask.id}`);
        task = await prisma.task.update({
          where: { id: existingTask.id },
          data: {
            title: externalTask.content,
            description: externalTask.description || null,
            completed: externalTask.is_completed,
            lastExternalUpdateAt: externalUpdatedAt,
            lastSyncedAt: new Date(),
            syncStatus: "SYNCED",
          },
        });
      } else {
        console.log(`Task not found locally - using native upsert`);
        
        const result = await prisma.$executeRaw`
          INSERT INTO "Task" (
            id, title, description, completed, "externalTaskId",
            "lastSyncedAt", "lastLocalUpdateAt", "lastExternalUpdateAt",
            "syncStatus", "createdAt", "updatedAt"
          ) VALUES (
            gen_random_uuid(),
            ${externalTask.content},
            ${externalTask.description || null},
            ${externalTask.is_completed},
            ${taskIdToUse},
            ${new Date()},
            ${new Date()},
            ${externalUpdatedAt},
            'SYNCED'::"SyncStatus",
            ${new Date()},
            ${new Date()}
          )
          ON CONFLICT ("externalTaskId") DO UPDATE SET
            title = EXCLUDED.title,
            description = EXCLUDED.description,
            completed = EXCLUDED.completed,
            "lastSyncedAt" = EXCLUDED."lastSyncedAt",
            "lastExternalUpdateAt" = EXCLUDED."lastExternalUpdateAt",
            "syncStatus" = EXCLUDED."syncStatus",
            "updatedAt" = EXCLUDED."updatedAt"
          RETURNING id, title
        `;
        
        task = await prisma.task.findFirst({
          where: { externalTaskId: taskIdToUse },
        });
        
        if (!task) {
          throw new Error("Failed to find task after upsert");
        }
        
        console.log(`Task upserted successfully: ${task.id}`);
      }

        console.log(`Synced task: ${externalTask.content} (${task.id})`);

        return { success: true, action: existingTask ? "updated" : "created", taskId: task.id };
        
      } catch (error: any) {
        if (error?.response?.status === 404) {
          console.log(`Task ${externalTaskId} not found in Todoist (may be deleted)`);
          await this.deleteTaskByExternalId(externalTaskId);
          return { success: true, action: "deleted_not_found" };
        }
        
        if (error.code === 'P2002' && attempt < maxAttempts) {
          console.log(`Attempt ${attempt}/${maxAttempts}: Race condition detected, will retry entire sync...`);
          lastError = error;
          await new Promise(resolve => setTimeout(resolve, attempt * 500));
          continue; 
        }
        
        console.error(`Failed to sync task ${externalTaskId} (attempt ${attempt}/${maxAttempts}):`, error.message);
        lastError = error;
        
        if (attempt === maxAttempts) {
          break;
        }
      }
    }
    
    console.error(`All ${maxAttempts} attempts failed for task ${externalTaskId}`);
    console.error(`Last error:`, lastError);
    
    return {
      success: true,
      action: "failed_will_retry_later",
      taskId: externalTaskId,
      message: "Sync failed after retries - will sync on next webhook or manual sync"
    };
  }

  /**
   * Delete a task by external ID (for webhooks when task deleted in Todoist)
   * @param externalTaskId 
   */
  async deleteTaskByExternalId(externalTaskId: string) {
    console.log(`Deleting task with external ID: ${externalTaskId}`);

    try {
      const task = await prisma.task.findUnique({
        where: { externalTaskId: externalTaskId },
      });

      if (!task) {
        console.log(`Task not found locally, nothing to delete`);
        return { success: true, action: "already_deleted" };
      }

      await prisma.task.delete({
        where: { id: task.id },
      });

      console.log(`Deleted local task: ${task.title}`);
      return { success: true, action: "deleted" };
    } catch (error: any) {
      console.error(`Failed to delete task ${externalTaskId}:`, error.message);
      throw error;
    }
  }
}
