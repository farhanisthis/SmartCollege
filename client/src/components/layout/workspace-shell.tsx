import type { ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { BarChart3, BookOpen, CalendarDays, ClipboardCheck, GraduationCap, Home, Layers, Settings, User, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import Header from "./header";

const overview = { label: "Overview", view: "overview", icon: Home };
const updates = { label: "Class updates", view: "updates", icon: Layers };
const timetable = { label: "Timetable", view: "timetable", icon: CalendarDays };

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [location] = useLocation();
  const search = useSearch();
  const view = new URLSearchParams(search).get("view") || "overview";
  const admin = user?.role === "admin";
  const role = admin ? "Administrator" : user?.role === "cr" ? "Class representative" : user?.role === "teacher" ? "Teacher" : "Student";
  const entries = admin ? [
    overview, { label: "People", view: "people", icon: Users },
    { label: "Sections", view: "sections", icon: Layers },
    { label: "Subjects", view: "subjects", icon: BookOpen }, timetable,
  ] : [
    overview, updates, ...(user?.role === "teacher" ? [] : [
      { label: "Attendance", view: "attendance", icon: ClipboardCheck },
    ]), timetable, ...(user?.role === "student" ? [
      { label: "Performance", view: "performance", icon: BarChart3 },
      { label: "Subjects", view: "subjects", icon: BookOpen },
    ] : []),
  ];
  const root = admin ? "/admin" : "/";
  return (
    <div className="academic-shell">
      <aside className="academic-sidebar">
        <Link href={root} className="academic-brand"><GraduationCap size={28} /> SmartCollege</Link>
        <p className="academic-role">{role}</p>
        <nav aria-label="Workspace" className="academic-nav">
          {entries.map(({ label, view: target, icon: Icon }) => (
            <Link key={target} href={target === "overview" ? root : root + "?view=" + target}
              aria-current={location === root && view === target ? "page" : undefined}>
              <Icon size={19} aria-hidden="true" /> {label}
            </Link>
          ))}
          <Link href="/profile" aria-current={location === "/profile" ? "page" : undefined}><User size={19} /> Account</Link>
          <Link href="/preferences" aria-current={location === "/preferences" ? "page" : undefined}><Settings size={19} /> Preferences</Link>
        </nav>
      </aside>
      <div className="min-w-0">
        <Header />
        {children}
      </div>
    </div>
  );
}
