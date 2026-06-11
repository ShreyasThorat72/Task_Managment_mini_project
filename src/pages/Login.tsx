import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTheme } from "../context/ThemeContext";
import { motion } from "motion/react";
import { CheckSquare, Mail, Lock, Eye, EyeOff, Sparkles, LogIn, Sun, Moon, Shield } from "lucide-react";

export const Login: React.FC = () => {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      showToast("Please enter both email and password.", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password, role);
        showToast("Account created successfully! Welcome.", "success");
      } else {
        await login(email, password);
        showToast("Logged in successfully. Welcome back!", "success");
      }
    } catch (err: any) {
      showToast(err.message || "An authentication error occurred", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Quickfill demo helper accounts
  const handleQuickFill = (type: "user" | "admin") => {
    if (type === "admin") {
      setEmail("admin@example.com");
      setPassword("password123");
      setIsRegister(false);
      showToast("Filled Administrator diagnostics email.", "info");
    } else {
      setEmail("user@example.com");
      setPassword("password123");
      setIsRegister(false);
      showToast("Filled Standard User diagnostics email.", "info");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center frosted-glass-bg p-4 relative overflow-hidden transition-colors duration-200">
      {/* Decorative backdrop blobs from the blueprint */}
      <div className="absolute top-[-10%] left-[-10%] w-[35%] h-[35%] rounded-full opacity-35 pointer-events-none" style={{ background: "radial-gradient(circle, #818cf8 0%, transparent 70%)" }}></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[45%] h-[45%] rounded-full opacity-25 pointer-events-none" style={{ background: "radial-gradient(circle, #f472b6 0%, transparent 70%)" }}></div>
      
      {/* Floating Theme Toggle (Styled for Glass Theme) */}
      <button
        onClick={toggleTheme}
        className="absolute top-5 right-5 p-2.5 rounded-xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-md text-white/85 hover:bg-white/10 transition z-20"
        aria-label="Toggle theme"
      >
        {isDarkMode ? <Sun className="w-5 h-5 text-amber-300" /> : <Moon className="w-5 h-5 text-indigo-300" />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md backdrop-blur-2xl bg-white/5 border border-white/10 shadow-2xl rounded-3xl p-6 md:p-8 relative z-10 text-white"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/40 mb-3">
            <CheckSquare className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-display">
            TaskMaster
          </h1>
          <p className="text-sm text-white/60 mt-1 text-center">
            {isRegister ? "Create an account to get started" : "Sign in to manage your daily tasks"}
          </p>
        </div>

        {/* Quick Fill Diagnostic Credentials Block */}
        <div className="mb-6 bg-white/5 p-3 rounded-2xl border border-white/10 text-[11px] leading-relaxed text-white/70">
          <div className="font-semibold text-white/95 flex items-center gap-1.5 mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Sandbox Quick Fill Diagnostic accounts:</span>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              onClick={() => handleQuickFill("user")}
              className="py-1.5 px-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/15 transition text-center cursor-pointer text-white/90"
            >
              Standard User Demo
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("admin")}
              className="py-1.5 px-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/15 transition text-center cursor-pointer text-white/90"
            >
              Administrator Demo
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email input */}
          <div>
            <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-white/45">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 focus:border-white/20 backdrop-blur-md transition"
              />
            </div>
          </div>

          {/* Password input */}
          <div>
            <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider mb-1.5">
              Secret Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-white/45">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2 text-sm bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-white/15 focus:border-white/20 backdrop-blur-md transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-white/45 hover:text-white/80"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Register-only Role Select fields */}
          {isRegister && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-white/60 uppercase tracking-wider">
                Privilege Role
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("user")}
                  className={`py-2 px-3 text-xs rounded-xl border flex items-center justify-center gap-2 transition cursor-pointer ${
                    role === "user"
                      ? "bg-white/15 border-indigo-400 text-white font-semibold"
                      : "border-white/10 hover:bg-white/5 text-white/60"
                  }`}
                >
                  Standard User
                </button>
                <button
                  type="button"
                  onClick={() => setRole("admin")}
                  className={`py-2 px-3 text-xs rounded-xl border flex items-center justify-center gap-2 transition cursor-pointer ${
                    role === "admin"
                      ? "bg-white/15 border-indigo-400 text-white font-semibold"
                      : "border-white/10 hover:bg-white/5 text-white/60"
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Admin
                </button>
              </div>
              <p className="text-[10px] text-white/40 mt-1.5 leading-normal">
                * Administrator accounts can view, edit, and delete tasks belonging to any user in the system.
              </p>
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>{isRegister ? "Create Account" : "Sign In"}</span>
              </>
            )}
          </button>
        </form>

        {/* Toggle signup/login options */}
        <div className="relative flex py-5 items-center">
          <div className="flex-grow border-t border-white/10" />
          <span className="flex-shrink mx-4 text-xs text-white/40">or</span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <button
          type="button"
          onClick={() => {
            setIsRegister(!isRegister);
            setEmail("");
            setPassword("");
          }}
          className="w-full text-center text-xs font-semibold text-indigo-300 hover:text-indigo-250 transition-colors py-1 focus:outline-none cursor-pointer"
        >
          {isRegister ? "Already have an account? Sign in here" : "Don't have an account? Sign up here"}
        </button>
      </motion.div>
    </div>
  );
};
