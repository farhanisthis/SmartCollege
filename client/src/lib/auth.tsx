import React, { createContext, useContext, useEffect, useState } from "react";
import { getApiUrl, queryClient } from "./queryClient";

interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: string;
  class: string;
  rollNumber?: string; // Add rollNumber for attendance matching
}

interface AuthContextType {
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    checkAuth();
  }, []);


  const checkAuth = async () => {
    try {
      const response = await fetch(getApiUrl("/api/auth/me"), {
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    const response = await fetch(getApiUrl("/api/auth/login"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
      credentials: "include",
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Sign-in failed. Please try again.");
    }

    const data = await response.json();
    queryClient.clear();
    setUser(data.user);
  };

  const logout = async () => {
    const response = await fetch(getApiUrl("/api/auth/logout"), {
      method: "POST",
      credentials: "include",
    });
    if (!response.ok) throw new Error("Failed to sign out");
    queryClient.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
