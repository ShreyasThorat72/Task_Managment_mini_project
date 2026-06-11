import React from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";

// Sub-component wrapper that switches screens according to Authentication state
const AppContent: React.FC = () => {
  const { user, loading } = useAuth();

  // Full-page diagnostic boot loader spinner
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 transition-colors">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold tracking-wide text-zinc-500 animate-pulse">
          Authenticating Secure Session Portal...
        </p>
      </div>
    );
  }

  // Choose viewport page based on authentication token resolution
  if (user) {
    return <Dashboard />;
  }

  return <Login />;
};

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
