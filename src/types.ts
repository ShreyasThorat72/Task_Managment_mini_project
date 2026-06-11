export interface User {
  id: string;
  email: string;
  role: "user" | "admin";
  createdAt: string;
}

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "completed";

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  createdAt: string;
}

export interface DashboardStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  highPriority: number;
  mediumPriority: number;
  lowPriority: number;
  overdue: number;
  progressRate: number;
  role: "user" | "admin";
}

export interface AuthState {
  token: string | null;
  user: User | null;
  loading: boolean;
}
