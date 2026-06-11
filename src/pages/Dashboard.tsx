import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTheme } from "../context/ThemeContext";
import { Task, DashboardStats, TaskPriority, TaskStatus } from "../types";
import api from "../services/api";
import { motion, AnimatePresence } from "motion/react";
import {
  CheckSquare,
  Search,
  Filter,
  ArrowUpDown,
  Plus,
  Edit2,
  Trash2,
  LogOut,
  Sun,
  Moon,
  TrendingUp,
  AlertCircle,
  Calendar,
  Clock,
  CheckCircle,
  Play,
  RotateCcw,
  Wifi,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ShieldAlert,
  SlidersHorizontal,
  X
} from "lucide-react";

export const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();

  // --- Core State ---
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isWsConnected, setIsWsConnected] = useState(false);

  // --- Filtering, Sorting & Pagination Controls ---
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(9);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  // --- Modal Forms State ---
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);

  // --- Task Fields (Forms) ---
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPriority, setFormPriority] = useState<TaskPriority>("medium");
  const [formStatus, setFormStatus] = useState<TaskStatus>("pending");
  const [formDueDate, setFormDueDate] = useState("");

  // Keep search timeout
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // --- API Fetchers ---
  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get("/tasks/dashboard/stats");
      setStats(res.data);
    } catch (err) {
      console.error("Failed to load statistics", err);
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        search,
        status: statusFilter,
        priority: priorityFilter,
        sortBy,
        sortOrder,
        page,
        limit,
      };
      const res = await api.get("/tasks", { params });
      setTasks(res.data.tasks);
      setTotalPages(res.data.pagination.totalPages);
      setTotalCount(res.data.pagination.total);
    } catch (err: any) {
      showToast(err.response?.data?.error || "Error loading tasks", "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, sortBy, sortOrder, page, limit, showToast]);

  // Initial loads and updates on controls
  useEffect(() => {
    fetchTasks();
    fetchStats();
  }, [fetchTasks, fetchStats]);

  // --- Real-Time Socket Connection ---
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;

    const connectWebSocket = () => {
      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}`;
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          setIsWsConnected(true);
          console.log("Real-time WebSockets synchronized.");
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "CONNECTION_SUCCESS") {
              console.log("WebSocket service confirmation:", data.message);
            } else if (
              data.type === "TASK_CREATED" ||
              data.type === "TASK_UPDATED" ||
              data.type === "TASK_DELETED"
            ) {
              // Trigger a light refresh of both tasks and stats in background
              fetchTasks();
              fetchStats();
              
              // Push context alert to user
              if (data.type === "TASK_CREATED") {
                showToast(`New task "${data.payload.title}" created!`, "info");
              } else if (data.type === "TASK_DELETED") {
                showToast(`Task was deleted.`, "info");
              } else if (data.type === "TASK_UPDATED") {
                showToast(`Task status synced live!`, "info");
              }
            }
          } catch (e) {
            console.error("Error parsing WS packet", e);
          }
        };

        ws.onclose = () => {
          setIsWsConnected(false);
          // Auto reconnect after 5 seconds
          reconnectTimeout = setTimeout(connectWebSocket, 5000);
        };

        ws.onerror = () => {
          setIsWsConnected(false);
        };
      } catch (e) {
        console.error("WebSocket start error", e);
      }
    };

    connectWebSocket();

    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [fetchTasks, fetchStats, showToast]);

  // --- Task Action Handlers ---

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast("Please provide a task title.", "error");
      return;
    }

    try {
      await api.post("/tasks", {
        title: formTitle,
        description: formDesc,
        priority: formPriority,
        status: formStatus,
        dueDate: formDueDate,
      });

      showToast("New task created successfully!", "success");
      setIsCreateOpen(false);
      resetForm();
      fetchTasks();
      fetchStats();
    } catch (err: any) {
      showToast(err.response?.data?.error || "Failed to create task", "error");
    }
  };

  const handleOpenEdit = (task: Task) => {
    setActiveTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description);
    setFormPriority(task.priority);
    setFormStatus(task.status);
    setFormDueDate(task.dueDate);
    setIsEditOpen(true);
  };

  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    if (!formTitle.trim()) {
      showToast("Task title cannot be blank.", "error");
      return;
    }

    try {
      await api.put(`/tasks/${activeTask.id}`, {
        title: formTitle,
        description: formDesc,
        priority: formPriority,
        status: formStatus,
        dueDate: formDueDate,
      });

      showToast("Task saved successfully!", "success");
      setIsEditOpen(false);
      setActiveTask(null);
      resetForm();
      fetchTasks();
      fetchStats();
    } catch (err: any) {
      showToast(err.response?.data?.error || "Failed to update task", "error");
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!window.confirm("Are you certain you want to permanently delete this task?")) {
      return;
    }

    try {
      await api.delete(`/tasks/${id}`);
      showToast("Task deleted successfully.", "success");
      fetchTasks();
      fetchStats();
    } catch (err: any) {
      showToast(err.response?.data?.error || "Failed to delete task", "error");
    }
  };

  const handleToggleStatus = async (task: Task) => {
    const nextStatus: TaskStatus =
      task.status === "completed"
        ? "pending"
        : task.status === "pending"
        ? "in_progress"
        : "completed";

    try {
      await api.put(`/tasks/${task.id}`, { status: nextStatus });
      showToast(`Task marked as ${nextStatus.replace("_", " ")}`, "success");
      fetchTasks();
      fetchStats();
    } catch (err: any) {
      showToast("Failed to switch task status", "error");
    }
  };

  const resetForm = () => {
    setFormTitle("");
    setFormDesc("");
    setFormPriority("medium");
    setFormStatus("pending");
    // default 3 days in future for date format
    setFormDueDate(new Date(Date.now() + 86400000 * 3).toISOString().split("T")[0]);
  };

  return (
    <div className="min-h-screen frosted-glass-bg text-white flex flex-col relative overflow-hidden transition-colors duration-200">
      {/* Decorative backdrop blobs from the blueprint */}
      <div className="absolute top-[-10%] left-[-10%] w-[45%] h-[45%] rounded-full opacity-35 pointer-events-none" style={{ background: "radial-gradient(circle, #818cf8 0%, transparent 70%)" }}></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[55%] h-[55%] rounded-full opacity-25 pointer-events-none" style={{ background: "radial-gradient(circle, #f472b6 0%, transparent 70%)" }}></div>

      {/* 1. Header Toolbar */}
      <header className="border-b border-white/10 bg-white/5 backdrop-blur-xl sticky top-0 z-40 px-4 md:px-8 py-4 transition-colors">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo / Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/40">
              <CheckSquare className="w-5.5 h-5.5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white font-display">TaskMaster</h1>
                {user?.role === "admin" && (
                  <span className="bg-white/15 text-amber-300 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-white/10 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Admin View
                  </span>
                )}
              </div>
              <p className="text-xs text-white/60 font-medium">
                Connected: {user?.email}
              </p>
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            
            {/* Real-Time Sync Indicator */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${
                isWsConnected
                  ? "bg-white/10 border-white/10 text-emerald-400"
                  : "bg-white/5 border-white/5 text-amber-400 animate-pulse"
              }`}
              title={isWsConnected ? "Live synchronized" : "Connecting sync server..."}
            >
              {isWsConnected ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-500" />}
              <span className="hidden md:inline">{isWsConnected ? "Live Synced" : "Offline Reconnecting..."}</span>
            </div>

            {/* Light / Dark selector button */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-white/10 text-white/80 hover:bg-white/10 transition cursor-pointer"
              title="Toggle application look"
            >
              {isDarkMode ? <Sun className="w-4.5 h-4.5 text-amber-300" /> : <Moon className="w-4.5 h-4.5 text-indigo-300" />}
            </button>

            {/* New Task click trigger */}
            <button
              onClick={() => {
                resetForm();
                setIsCreateOpen(true);
              }}
              className="bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-lg shadow-indigo-500/30 transition flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Create Task</span>
            </button>

            <button
              onClick={logout}
              className="p-2.5 rounded-xl border border-white/10 text-red-400 hover:bg-white/10 transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Dashboard Container */}
      <main className="flex-grow p-4 md:p-8 max-w-7xl w-full mx-auto space-y-8">
        
        {/* KPI stats section */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card: Total */}
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg transition duration-200 hover:bg-white/10">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Total Tasks</span>
              <span className="p-1 px-2 text-[10px] font-bold bg-white/10 text-white/80 rounded-xl">Scope</span>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-white">
                {stats?.total ?? 0}
              </span>
              <span className="text-xs text-white/40">registered</span>
            </div>
          </div>

          {/* Card: Progress Graph & Completion */}
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg transition duration-200 hover:bg-white/10 flex gap-4 items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-white/60 uppercase tracking-wider block">Completed</span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-emerald-400">
                  {stats?.completed ?? 0}
                </span>
                <span className="text-xs text-white/40">/{stats?.total ?? 0}</span>
              </div>
            </div>
            {/* Minimal High-Contrast SVG Circular completion chart */}
            <div className="relative w-14 h-14 shrink-0">
              <svg className="w-full h-full" viewBox="0 0 36 36">
                <path
                  className="text-white/10"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-emerald-400 stroke-current transition-all duration-300"
                  strokeDasharray={`${stats?.progressRate ?? 0}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">
                {stats?.progressRate ?? 0}%
              </div>
            </div>
          </div>

          {/* Card: Pending & In Progress active */}
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg transition duration-200 hover:bg-white/10">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Active Tasks</span>
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-ping" />
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-3">
              <div>
                <span className="text-3xl font-extrabold tracking-tight text-amber-300">
                  {stats?.inProgress ?? 0}
                </span>
                <span className="text-[10px] text-white/50 block font-medium uppercase mt-0.5">In Progress</span>
              </div>
              <div className="border-l border-white/10 pl-3">
                <span className="text-3xl font-extrabold tracking-tight text-white/90">
                  {stats?.pending ?? 0}
                </span>
                <span className="text-[10px] text-white/50 block font-medium uppercase mt-0.5">Pending</span>
              </div>
            </div>
          </div>

          {/* Card: Urgent alerts (Overdue & High Priority) */}
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg transition duration-200 hover:bg-white/10">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Urgent Alerts</span>
              <AlertCircle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="mt-4 flex items-baseline gap-3">
              <div>
                <span className="text-3xl font-extrabold tracking-tight text-rose-400">
                  {stats?.overdue ?? 0}
                </span>
                <span className="text-[10px] text-white/50 block font-medium uppercase mt-0.5">Overdue</span>
              </div>
              <div className="border-l border-white/10 pl-3">
                <span className="text-3xl font-extrabold tracking-tight text-violet-300">
                  {stats?.highPriority ?? 0}
                </span>
                <span className="text-[10px] text-white/50 block font-medium uppercase mt-0.5">High Priority</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Filtering and controls segment */}
        <section className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Search Input Box */}
            <div className="relative flex-1 max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center">
                <Search className="w-4 h-4 text-white/45" />
              </span>
              <input
                type="text"
                placeholder="Search tasks title or description..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1); // Return to first page on search
                }}
                className="w-full pl-9 pr-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition"
              />
            </div>

            {/* Quick action details info icon */}
            <div className="text-xs font-semibold text-white/70 flex items-center gap-1.5 self-center">
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
              <span>
                {totalCount} task{totalCount !== 1 && "s"} found
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            
            {/* Status Filter */}
            <div>
              <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">
                Filter Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-white/10 bg-[#1c1a53]/80 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {/* Priority Filter */}
            <div>
              <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">
                Filter Priority
              </label>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-white/10 bg-[#1c1a53]/80 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
              >
                <option value="all">All Priorities</option>
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>

            {/* Sort Field */}
            <div>
              <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">
                Sort By Field
              </label>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                }}
                className="w-full text-xs p-2.5 rounded-xl border border-white/10 bg-[#1c1a53]/80 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
              >
                <option value="createdAt">Creation Date</option>
                <option value="dueDate">Due Date</option>
                <option value="title">Alphabetical Title</option>
                <option value="priority">Priority Level</option>
              </select>
            </div>

            {/* Sort Order */}
            <div>
              <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">
                Sorting Order
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setSortOrder("asc")}
                  className={`p-2 rounded-xl text-xs border font-medium transition cursor-pointer ${
                    sortOrder === "asc"
                      ? "bg-white/15 border-indigo-400 text-white"
                      : "border-white/10 text-white/60 hover:bg-white/5"
                  }`}
                >
                  Ascending
                </button>
                <button
                  onClick={() => setSortOrder("desc")}
                  className={`p-2 rounded-xl text-xs border font-medium transition cursor-pointer ${
                    sortOrder === "desc"
                      ? "bg-white/15 border-indigo-400 text-white"
                      : "border-white/10 text-white/60 hover:bg-white/5"
                  }`}
                >
                  Descending
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Task Grid Lists */}
        {loading ? (
          <div className="py-24 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Loading task library...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-dashed border-zinc-250 dark:border-zinc-800 py-16 text-center shadow-sm">
            <CheckSquare className="w-12 h-12 text-zinc-350 dark:text-zinc-600 mx-auto stroke-[1.5] mb-4" />
            <h3 className="text-lg font-bold tracking-tight">No tasks match criteria</h3>
            <p className="text-zinc-500 dark:text-zinc-400 text-sm max-w-md mx-auto mt-1">
              Create a new task, or loosen your filter controls to view items.
            </p>
            <button
              onClick={() => {
                resetForm();
                setIsCreateOpen(true);
              }}
              className="mt-5 inline-flex items-center gap-2 bg-indigo-650 hover:bg-indigo-750 active:bg-indigo-850 bg-indigo-600 text-white text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Your First Task</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {tasks.map((task) => {
                const isOverdue =
                  task.status !== "completed" &&
                  task.dueDate < new Date().toISOString().split("T")[0];

                return (
                  <motion.div
                    key={task.id}
                    layoutId={task.id}
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -10 }}
                    transition={{ duration: 0.18 }}
                    className={`backdrop-blur-xl bg-white/5 border rounded-3xl shadow-xl hover:bg-white/10 transition-all flex flex-col justify-between overflow-hidden relative group hover:-translate-y-0.5 duration-200 ${
                      isOverdue
                        ? "border-rose-500/30 ring-1 ring-rose-500/20 bg-rose-500/5"
                        : task.status === "completed"
                        ? "border-white/5 opacity-60"
                        : "border-white/10"
                    }`}
                  >
                    
                    {/* Status Top Strip */}
                    <div
                      className={`h-1.5 w-full ${
                        task.status === "completed"
                          ? "bg-emerald-400"
                          : task.status === "in_progress"
                          ? "bg-amber-400"
                          : "bg-indigo-400"
                      }`}
                    />

                    <div className="p-5 flex-grow space-y-4">
                      
                      {/* Priority Tag & Badges row */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full border ${
                            task.priority === "high"
                              ? "bg-rose-500/15 text-rose-300 border-rose-500/25"
                              : task.priority === "medium"
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/25"
                              : "bg-white/10 text-white/70 border-white/5"
                          }`}
                        >
                          {task.priority} priority
                        </span>

                        {isOverdue && (
                          <span className="bg-rose-500/15 text-rose-300 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-xl border border-rose-500/20 flex items-center gap-1 animate-pulse">
                            <Clock className="w-3 h-3" />
                            Overdue
                          </span>
                        )}
                      </div>

                      {/* Header Title / Description info */}
                      <div>
                        <h4
                          className={`font-semibold tracking-tight text-base group-hover:text-indigo-300 transition-colors break-words text-white ${
                            task.status === "completed" ? "line-through text-white/40" : ""
                          }`}
                        >
                          {task.title}
                        </h4>
                        <p className="text-white/60 text-xs mt-1.5 line-clamp-3 leading-relaxed break-words">
                          {task.description || "No supplemental details provided."}
                        </p>
                      </div>

                      {/* Due date visual badge */}
                      <div className="pt-2 flex items-center gap-2 text-xs text-white/50 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Due: {task.dueDate}</span>
                      </div>
                    </div>

                    {/* Operational visual controls overlay / action footer */}
                    <div className="px-5 py-3.5 border-t border-white/10 bg-white/5 flex items-center justify-between gap-2 shrink-0">
                      
                      {/* Interactive toggle task completion */}
                      <button
                        onClick={() => handleToggleStatus(task)}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5 border transition cursor-pointer ${
                          task.status === "completed"
                            ? "bg-emerald-500/10 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/15"
                            : task.status === "in_progress"
                            ? "bg-amber-500/10 border-amber-400/30 text-amber-300 hover:bg-amber-500/15"
                            : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                        }`}
                        title="Click to advance status"
                      >
                        {task.status === "completed" ? (
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        ) : task.status === "in_progress" ? (
                          <Play className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5 text-indigo-400" />
                        )}
                        <span>
                          {task.status === "completed"
                            ? "Completed"
                            : task.status === "in_progress"
                            ? "In Progress"
                            : "Pending"}
                        </span>
                      </button>

                      {/* Action buttons (Edit & Delete) */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(task)}
                          className="p-1.5 px-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition shrink-0 cursor-pointer"
                          title="Modify content"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 px-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 rounded-lg transition shrink-0 cursor-pointer"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* 5. Pagination Actions row */}
        {totalPages > 1 && (
          <section className="flex items-center justify-between border-t border-white/10 pt-6">
            <span className="text-xs text-white/60">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-2 px-3 border border-white/10 rounded-xl hover:bg-white/10 disabled:opacity-30 transition shrink-0 cursor-pointer text-xs text-white/80 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 px-3 border border-white/10 rounded-xl hover:bg-white/10 disabled:opacity-30 transition shrink-0 cursor-pointer text-xs text-white/80 flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}
      </main>

      {/* --- Task Creation Modal Dialog --- */}
      <AnimatePresence>
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            
            {/* Backdrop cover */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCreateOpen(false)}
              className="absolute inset-0 bg-[#0d0a21]/75 backdrop-blur-md"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="relative w-full max-w-lg backdrop-blur-2xl bg-[#1c1a53]/95 border border-white/15 rounded-3xl shadow-2xl p-6 space-y-4 text-white"
            >
              <div className="flex justify-between items-center pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-white/10 text-indigo-300 rounded-lg">
                    <Plus className="w-4 h-4" />
                  </span>
                  <h3 className="text-lg font-bold tracking-tight text-white font-display">Create Task</h3>
                </div>
                <button
                  onClick={() => setIsCreateOpen(false)}
                  className="text-white/45 hover:text-white transition shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-4 text-white">
                
                {/* Title */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Task Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Draft product specification"
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Task Description
                  </label>
                  <textarea
                    rows={3}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Describe specific details, instructions, or sub-items associated with this task..."
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition"
                  />
                </div>

                {/* Priority & Status Controls row */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                      Priority Level
                    </label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                      className="w-full text-sm p-2 rounded-xl bg-[#1c1a53] border border-white/10 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                      Starting Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
                      className="w-full text-sm p-2 rounded-xl bg-[#1c1a53] border border-white/10 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Due Date Input field */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Target Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition shadow-md whitespace-nowrap"
                  />
                </div>

                {/* Form submit footer */}
                <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 border border-white/10 rounded-xl text-sm font-semibold hover:bg-white/10 transition cursor-pointer text-white/80"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-500/20 transition px-5 py-2 cursor-pointer"
                  >
                    Save Task
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- Task Updating Modal Dialog --- */}
      <AnimatePresence>
        {isEditOpen && activeTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsEditOpen(false);
                setActiveTask(null);
              }}
              className="absolute inset-0 bg-[#0d0a21]/75 backdrop-blur-md"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="relative w-full max-w-lg backdrop-blur-2xl bg-[#1c1a53]/95 border border-white/15 rounded-3xl shadow-2xl p-6 space-y-4 text-white"
            >
              <div className="flex justify-between items-center pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-white/10 text-indigo-300 rounded-lg">
                    <Edit2 className="w-4 h-4" />
                  </span>
                  <h3 className="text-lg font-bold tracking-tight text-white font-display">Modify Task Content</h3>
                </div>
                <button
                  onClick={() => {
                    setIsEditOpen(false);
                    setActiveTask(null);
                  }}
                  className="text-white/45 hover:text-white transition shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateTask} className="space-y-4 text-white">
                
                {/* Title */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Task Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Task summary Title"
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Task Description
                  </label>
                  <textarea
                    rows={3}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Enter granular details regarding the task deliverables..."
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition"
                  />
                </div>

                {/* Priority & Status Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                      Priority Level
                    </label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                      className="w-full text-sm p-2 rounded-xl bg-[#1c1a53] border border-white/10 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                      Current status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
                      className="w-full text-sm p-2 rounded-xl bg-[#1c1a53] border border-white/10 text-white focus:outline-none focus:ring-1 focus:ring-indigo-400 cursor-pointer"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Due Date fields */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
                    Target Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/15 backdrop-blur-md transition shadow-md whitespace-nowrap"
                  />
                </div>

                {/* Form submit/cancel footer */}
                <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditOpen(false);
                      setActiveTask(null);
                    }}
                    className="px-4 py-2 border border-white/10 rounded-xl text-sm font-semibold hover:bg-white/10 transition cursor-pointer text-white/80"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-500/20 transition px-5 py-2 cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
