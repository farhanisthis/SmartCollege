import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./lib/auth.tsx";
import { ThemeProvider } from "@/hooks/use-theme";
import { WebSocketProvider } from "@/contexts/WebSocketContext";
import AdminPage from "@/pages/admin";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import Dashboard from "@/pages/dashboard";
import Login from "@/pages/login";
import Profile from "@/pages/profile";
import Preferences from "@/pages/preferences";
import ProtectedRoute from "@/components/auth/protected-route";
import NotFound from "@/pages/not-found";

function WorkspaceHome() {
  const { user } = useAuth();
  return user?.role === "admin" ? <Redirect to="/admin" replace /> : <Dashboard />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/admin">
        <ProtectedRoute><AdminPage /></ProtectedRoute>
      </Route>
      <Route path="/profile">
        <ProtectedRoute>
          <Profile />
        </ProtectedRoute>
      </Route>
      <Route path="/preferences">
        <ProtectedRoute>
          <Preferences />
        </ProtectedRoute>
      </Route>
      <Route path="/">
        <ProtectedRoute>
          <WorkspaceHome />
        </ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="system" storageKey="smartupdates-ui-theme">
        <TooltipProvider>
          <AuthProvider>
            <WebSocketProvider>
              <Toaster />
              <Router />
            </WebSocketProvider>
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
