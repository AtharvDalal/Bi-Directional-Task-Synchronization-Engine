import { Request, Response } from "express";
import { TaskService } from "@/services/task.service";
import { asyncHandler } from "@/common/utils/async-handler";
import { getStringParam } from "@/api/v1/utils/param.util";

export class TaskController {
  private readonly taskService = new TaskService();

  create = asyncHandler(
    async (req: Request, res: Response) => {

      const task = await this.taskService.createTask(req.body);

      console.error("Returning task:", {
        id: task.id,
        syncStatus: task.syncStatus,
        externalTaskId: task.externalTaskId
      });

      res.status(201).json(task);
    }
  );

  getAll = asyncHandler(
    async (_req: Request, res: Response) => {
      const tasks = await this.taskService.getAllTasks();
      res.json(tasks);
    }
  );

  getById = asyncHandler(
    async (req: Request, res: Response) => {
      const id = getStringParam(req.params.id, "id");
      const task = await this.taskService.getTaskById(id);
      res.json(task);
    }
  );

  update = asyncHandler(
    async (req: Request, res: Response) => {
      const id = getStringParam(req.params.id, "id");
      const task = await this.taskService.updateTask(id, req.body);
      res.json(task);
    }
  );

  delete = asyncHandler(
    async (req: Request, res: Response) => {
      const id = getStringParam(req.params.id, "id");
      await this.taskService.deleteTask(id);
      res.status(204).send();
    }
  );
}
