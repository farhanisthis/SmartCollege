import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation } from "wouter";

export default function Header() {
  const { user, logout } = useAuth();
  const isMobile = useIsMobile();
  const [, setLocation] = useLocation();

  const { toast } = useToast();
  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      toast({
        variant: "destructive",
        title: "Couldn’t sign out",
        description: "Please try again.",
      });
    }
  };

  const navigateToProfile = () => {
    setLocation("/profile");
  };

  const navigateToPreferences = () => {
    setLocation("/preferences");
  };

  return (
    <header
      className="bg-card border-b border-border sticky top-0 z-50"
      data-testid="header"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-14">
          <Link href="/" className="flex items-center space-x-2">
            <div className="bg-primary p-1.5 rounded-lg shadow-sm">
              <GraduationCap className="h-5 w-5 text-primary-foreground" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-semibold text-foreground leading-none tracking-tight">Smart College</span>
              <span className="text-[9px] font-black text-primary uppercase tracking-widest mt-0.5">
                {user?.role === "admin" ? "Administration" : user?.role === "teacher" ? "Teacher Portal" : user?.role === "cr" ? "CR Dashboard" : "Student Portal"}
              </span>
            </div>
          </Link>

          <div className="flex items-center space-x-2">
            {/* Theme Toggle - hidden on mobile to save space */}
            {!isMobile && <ThemeToggle />}

            {/* User Menu */}
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="flex items-center space-x-2 p-0 h-auto hover:bg-transparent"
                    aria-label="Account menu"
                    data-testid="button-user-menu"
                  >
                    <span className="hidden sm:inline">{user.name}</span>
                    <div className="w-8 h-8 rounded-full border-2 border-primary p-0.5 flex items-center justify-center">
                        <Avatar className="h-full w-full">

                        <AvatarFallback className="bg-secondary text-primary font-bold text-[10px]" data-testid="user-avatar">
                            {user.name
                            .trim().split(/\s+/).slice(0, 2)
                            .map((n) => n[0])
                            .join("")}
                        </AvatarFallback>
                        </Avatar>
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {isMobile && (
                    <>
                      <div className="px-2 py-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Theme</span>
                          <ThemeToggle />
                        </div>
                      </div>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem
                    onClick={navigateToProfile}
                    data-testid="menu-profile"
                  >
                    <span>Profile Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={navigateToPreferences}
                    data-testid="menu-preferences"
                  >
                    <span>Preferences</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    data-testid="menu-logout"
                  >
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
