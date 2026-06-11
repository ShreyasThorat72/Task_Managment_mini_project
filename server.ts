import express from "express";
import http from "http";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import { db, User, Task } from "./server/db";

const app = express();
const server = http.createServer(app);
const PORT = 3000;

// Enable JSON body parsed inputs
app.use(express.json());

// JWT Secret Handling
const JWT_SECRET = process.env.JWT_SECRET || "task_manager_jwt_secret_9876543210_dev";

// --- WebSocket Setup for Real-time Task Sync ---
const wss = new WebSocketServer({ server });

function broadcastUpdate(type: string, payload: any) {
  const data = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

wss.on("connection", (ws) => {
  // Direct greeting message
  ws.send(JSON.stringify({ type: "CONNECTION_SUCCESS", message: "Real-time task synchronization service connected." }));
});

// --- Auth Middleware ---
interface AuthenticatedRequest extends express.Request {
  user?: {
    id: string;
    email: string;
    role: "user" | "admin";
  };
}

const authenticateToken = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "Access token is missing" });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.status(403).json({ error: "Invalid or expired access token" });
      return;
    }
    req.user = decoded as { id: string; email: string; role: "user" | "admin" };
    next();
  });
};

// --- API Endpoints ---

// 1. Auth: Register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    if (db.getUserByEmail(email)) {
      res.status(400).json({ error: "User already exists with this email" });
      return;
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Clean role: defaults to user, unless specified
    let userRole: "user" | "admin" = "user";
    if (role === "admin" || email.toLowerCase().includes("admin@") || email.toLowerCase().startsWith("admin")) {
      userRole = "admin";
    }

    const newUser = db.createUser(email, passwordHash, userRole);

    // Sign JWT immediately to auto login the user
    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        createdAt: newUser.createdAt
      }
    });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error during registration", details: e.message });
  }
});

// 2. Auth: Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const user = db.getUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Check password hash match
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Sign JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error during login" });
  }
});

// 3. Auth: Current User Details
app.get("/api/auth/me", authenticateToken, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const user = db.getUserById(req.user.id);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  });
});

// 4. Tasks: Get List (CRUD - Read)
app.get("/api/tasks", authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Role-based retrieve
    // Administrators can fetch ALL tasks across the system, regular users only fetch their own
    let tasks = req.user.role === "admin" ? db.getTasks() : db.getTasksByUserId(req.user.id);

    // Apply Filters & Search
    const search = req.query.search as string;
    const status = req.query.status as string;
    const priority = req.query.priority as string;

    if (search) {
      const lowerSearch = search.toLowerCase();
      tasks = tasks.filter(
        t => t.title.toLowerCase().includes(lowerSearch) || t.description.toLowerCase().includes(lowerSearch)
      );
    }

    if (status && status !== "all") {
      tasks = tasks.filter(t => t.status === status);
    }

    if (priority && priority !== "all") {
      tasks = tasks.filter(t => t.priority === priority);
    }

    // Apply Sorting
    const sortBy = (req.query.sortBy as string) || "createdAt";
    const sortOrder = (req.query.sortOrder as string) || "desc";

    tasks.sort((a: any, b: any) => {
      let comparison = 0;
      if (sortBy === "dueDate" || sortBy === "createdAt") {
        comparison = new Date(a[sortBy]).getTime() - new Date(b[sortBy]).getTime();
      } else {
        comparison = String(a[sortBy]).localeCompare(String(b[sortBy]));
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    // Pagination
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 9;
    const startIndex = (page - 1) * limit;

    const totalTasks = tasks.length;
    const paginatedTasks = tasks.slice(startIndex, startIndex + limit);

    res.json({
      tasks: paginatedTasks,
      pagination: {
        total: totalTasks,
        page,
        limit,
        totalPages: Math.ceil(totalTasks / limit) || 1
      }
    });
  } catch (e: any) {
    res.status(500).json({ error: "Failed to fetch tasks", details: e.message });
  }
});

// 5. Tasks: Create (CRUD - Create)
app.post("/api/tasks", authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { title, description, priority, status, dueDate } = req.body;

    if (!title) {
      res.status(400).json({ error: "Task title is required" });
      return;
    }

    const taskData = {
      title,
      description: description || "",
      priority: priority || "medium",
      status: status || "pending",
      dueDate: dueDate || new Date(Date.now() + 86400000 * 3).toISOString().split("T")[0] // Default due date 3 days out
    };

    const newTask = db.createTask(req.user.id, taskData);

    // Broadcast real-time message
    broadcastUpdate("TASK_CREATED", newTask);

    res.status(201).json(newTask);
  } catch (e: any) {
    res.status(500).json({ error: "Failed to create task", details: e.message });
  }
});

// 6. Tasks: Update (CRUD - Update)
app.put("/api/tasks/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { id } = req.params;
    const task = db.getTaskById(id);

    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Role-based protection: only task owners or admin can update
    if (task.userId !== req.user.id && req.user.role !== "admin") {
      res.status(403).json({ error: "Access denied. Cannot update others' tasks." });
      return;
    }

    const { title, description, priority, status, dueDate } = req.body;
    const updates: Partial<Omit<Task, "id" | "userId" | "createdAt">> = {};

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (priority !== undefined) updates.priority = priority;
    if (status !== undefined) updates.status = status;
    if (dueDate !== undefined) updates.dueDate = dueDate;

    const updatedTask = db.updateTask(id, updates);

    // Broadcast update
    broadcastUpdate("TASK_UPDATED", updatedTask);

    res.json(updatedTask);
  } catch (e: any) {
    res.status(500).json({ error: "Failed to update task", details: e.message });
  }
});

// 7. Tasks: Delete (CRUD - Delete)
app.delete("/api/tasks/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { id } = req.params;
    const task = db.getTaskById(id);

    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    // Role-based protection: only task owners or admin can delete
    if (task.userId !== req.user.id && req.user.role !== "admin") {
      res.status(403).json({ error: "Access denied. Cannot delete others' tasks." });
      return;
    }

    db.deleteTask(id);

    // Broadcast deletion
    broadcastUpdate("TASK_DELETED", { id });

    res.json({ message: "Task deleted successfully", id });
  } catch (e: any) {
    res.status(500).json({ error: "Failed to delete task", details: e.message });
  }
});

// 8. Dashboard Statistics
app.get("/api/tasks/dashboard/stats", authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Role-based retrieves
    const userRole = req.user.role;
    const tasks = userRole === "admin" ? db.getTasks() : db.getTasksByUserId(req.user.id);

    const total = tasks.length;
    const completed = tasks.filter(t => t.status === "completed").length;
    const pending = tasks.filter(t => t.status === "pending").length;
    const inProgress = tasks.filter(t => t.status === "in_progress").length;
    const highPriority = tasks.filter(t => t.priority === "high").length;
    const mediumPriority = tasks.filter(t => t.priority === "medium").length;
    const lowPriority = tasks.filter(t => t.priority === "low").length;

    // Check overdue tasks (due date prior to today (YYYY-MM-DD) and not completed)
    const todayStr = new Date().toISOString().split("T")[0];
    const overdue = tasks.filter(t => t.status !== "completed" && t.dueDate < todayStr).length;

    // Completion percentage calculation
    const progressRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    res.json({
      total,
      completed,
      pending,
      inProgress,
      highPriority,
      mediumPriority,
      lowPriority,
      overdue,
      progressRate,
      role: userRole
    });
  } catch (e: any) {
    res.status(500).json({ error: "Failed to calculate statistics", details: e.message });
  }
});

// --- Integration with Vite Environment ---

if (process.env.NODE_ENV !== "production") {
  createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  }).then((vite) => {
    app.use(vite.middlewares);
    console.log("Vite middleware attached in Development mode.");
  });
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// Fallback error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: "Something went wrong server-side." });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Node Full-Stack server is actively running on http://localhost:${PORT}`);
});
