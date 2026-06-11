import React, { createContext, useContext, useState, useEffect } from "react";
import { User, AuthState } from "../types";
import api from "../services/api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, role?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    token: localStorage.getItem("task_auth_token"),
    user: null,
    loading: true,
  });

  useEffect(() => {
    const bootstrapAuth = async () => {
      const token = localStorage.getItem("task_auth_token");
      if (!token) {
        setState((prev) => ({ ...prev, loading: false }));
        return;
      }

      try {
        const res = await api.get("/auth/me");
        setState({
          token,
          user: res.data,
          loading: false,
        });
      } catch (err) {
        console.error("Token verification failed, logging out", err);
        localStorage.removeItem("task_auth_token");
        setState({
          token: null,
          user: null,
          loading: false,
        });
      }
    };

    bootstrapAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const res = await api.post("/auth/login", { email, password });
      const { token, user } = res.data;
      localStorage.setItem("task_auth_token", token);
      setState({
        token,
        user,
        loading: false,
      });
    } catch (err: any) {
      setState((prev) => ({ ...prev, loading: false }));
      const message = err.response?.data?.error || "Invalid credentials. Please try again.";
      throw new Error(message);
    }
  };

  const register = async (email: string, password: string, role?: string) => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const res = await api.post("/auth/register", { email, password, role });
      const { token, user } = res.data;
      localStorage.setItem("task_auth_token", token);
      setState({
        token,
        user,
        loading: false,
      });
    } catch (err: any) {
      setState((prev) => ({ ...prev, loading: false }));
      const message = err.response?.data?.error || "Failed to create account. Email might be in use.";
      throw new Error(message);
    }
  };

  const logout = () => {
    localStorage.removeItem("task_auth_token");
    setState({
      token: null,
      user: null,
      loading: false,
    });
  };

  return (
    <AuthContext.Provider value={{ user: state.user, token: state.token, loading: state.loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
