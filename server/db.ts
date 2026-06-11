import fs from "fs";
import path from "path";

// Define the DB file path
const DB_FILE_PATH = path.join(process.cwd(), "database.json");

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  status: "pending" | "in_progress" | "completed";
  dueDate: string;
  createdAt: string;
}

interface DatabaseSchema {
  users: User[];
  tasks: Task[];
}

class FileDatabase {
  private cache: DatabaseSchema = { users: [], tasks: [] };

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, "utf8");
        this.cache = JSON.parse(raw);
        // Ensure standard fields
        if (!Array.isArray(this.cache.users)) this.cache.users = [];
        if (!Array.isArray(this.cache.tasks)) this.cache.tasks = [];
      } else {
        this.save();
      }
    } catch (e) {
      console.error("Database loading failed, starting with fresh store", e);
      this.cache = { users: [], tasks: [] };
    }
  }

  private save() {
    try {
      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(this.cache, null, 2), "utf8");
    } catch (e) {
      console.error("Database saving failed", e);
    }
  }

  // --- Users Operations ---
  public getUsers(): User[] {
    this.load();
    return this.cache.users;
  }

  public getUserByEmail(email: string): User | undefined {
    this.load();
    return this.cache.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public getUserById(id: string): User | undefined {
    this.load();
    return this.cache.users.find(u => u.id === id);
  }

  public createUser(email: string, passwordHash: string, role: "user" | "admin" = "user"): User {
    this.load();
    const newUser: User = {
      id: "usr_" + Math.random().toString(36).substring(2, 11),
      email,
      passwordHash,
      role,
      createdAt: new Date().toISOString()
    };
    this.cache.users.push(newUser);
    this.save();
    return newUser;
  }

  // --- Tasks Operations ---
  public getTasks(): Task[] {
    this.load();
    return this.cache.tasks;
  }

  public getTaskById(id: string): Task | undefined {
    this.load();
    return this.cache.tasks.find(t => t.id === id);
  }

  public getTasksByUserId(userId: string): Task[] {
    this.load();
    return this.cache.tasks.filter(t => t.userId === userId);
  }

  public createTask(userId: string, taskData: Omit<Task, "id" | "userId" | "createdAt">): Task {
    this.load();
    const newTask: Task = {
      id: "tsk_" + Math.random().toString(36).substring(2, 11),
      userId,
      ...taskData,
      createdAt: new Date().toISOString()
    };
    this.cache.tasks.push(newTask);
    this.save();
    return newTask;
  }

  public updateTask(id: string, updates: Partial<Omit<Task, "id" | "userId" | "createdAt">>): Task | null {
    this.load();
    const index = this.cache.tasks.findIndex(t => t.id === id);
    if (index === -1) return null;

    this.cache.tasks[index] = {
      ...this.cache.tasks[index],
      ...updates
    };
    this.save();
    return this.cache.tasks[index];
  }

  public deleteTask(id: string): boolean {
    this.load();
    const originalLength = this.cache.tasks.length;
    this.cache.tasks = this.cache.tasks.filter(t => t.id !== id);
    if (this.cache.tasks.length === originalLength) return false;
    this.save();
    return true;
  }
}

export const db = new FileDatabase();
