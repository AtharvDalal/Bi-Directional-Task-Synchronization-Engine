import axios, { AxiosInstance } from "axios";

interface TodoistTask {
  id: string;
  content: string;
  description: string;
  is_completed: boolean;
  created_at: string;
  updated_at?: string;
}

export class TodoistService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: "https://api.todoist.com/rest/v2",
      headers: {
        Authorization: `Bearer ${process.env.TODOIST_API_TOKEN}`,
        "Content-Type": "application/json",
      },
    });
  }

  async createTask(data: {
    content: string;
    description?: string;
  }): Promise<TodoistTask> {
    console.error(" TodoistService.createTask called");
    console.error("Data:", data);
    console.error(" API Token:", process.env.TODOIST_API_TOKEN ? "SET" : "MISSING");
    
    try {
      const res = await this.client.post("/tasks", data);
      console.error(" Todoist API response:", res.data);
      return res.data;
    } catch (error: any) {
      console.error("Todoist API ERROR!");
      console.error("Status:", error?.response?.status);
      console.error("Data:", error?.response?.data);
      console.error("Message:", error.message);
      throw error;
    }
  }

  async updateTask(
    externalTaskId: string,
    data: {
      content?: string;
      description?: string;
      completed?: boolean;
    }
  ): Promise<TodoistTask> {
    console.log("Updating task in Todoist:", externalTaskId);
    const res = await this.client.post(`/tasks/${externalTaskId}`, data);
    return res.data;
  }

  async getTask(externalTaskId: string): Promise<TodoistTask> {
    const res = await this.client.get(`/tasks/${externalTaskId}`);
    return res.data;
  }

  async getTasks(): Promise<TodoistTask[]> {
    const res = await this.client.get("/tasks");
    return res.data;
  }

  async closeTask(externalTaskId: string): Promise<void> {
    await this.client.post(`/tasks/${externalTaskId}/close`);
  }

  async reopenTask(externalTaskId: string): Promise<void> {
    await this.client.post(`/tasks/${externalTaskId}/reopen`);
  }

  async deleteTask(externalTaskId: string): Promise<void> {
    console.log("Deleting task from Todoist:", externalTaskId);
    try {
      await this.client.delete(`/tasks/${externalTaskId}`);
      console.log("Task deleted from Todoist successfully");
    } catch (error: any) {
      console.error(" Todoist delete error:", error?.response?.status, error?.response?.data);
      throw error;
    }
  }
}
