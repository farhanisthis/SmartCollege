import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BarChart3, CalendarDays, ChevronRight, ClipboardCheck, Clock3, Megaphone, Users } from "lucide-react";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { UpdateWithAuthor } from "@shared/schema";
import UpdateCard from "@/components/updates/update-card";

type Slot = { _id: string; section: string; day: string; timeSlot: string; room?: string; subject: { name: string } };
type Metrics = { attendancePercentage: number; overallScore: number };

export function AcademicOverview({ updates, updateCount, feedError, onRefresh }: {
  updates: UpdateWithAuthor[];
  updateCount?: number;
  feedError: boolean;
  onRefresh: () => void;
}) {
  const { user } = useAuth();
  const student = user?.role === "student";
  const representative = user?.role === "cr";
  const schedule = useQuery<{ data: Slot[] }>({ queryKey: ["/api/timetable", user?.id], staleTime: 0, queryFn: async () => (await apiRequest("GET", "/api/timetable")).json() });
  const metrics = useQuery<Metrics>({ queryKey: ["/api/performance/metrics", user?.id], enabled: student, staleTime: 0, queryFn: async () => (await apiRequest("GET", "/api/performance/metrics")).json() });
  const now = new Date();
  const day = new Intl.DateTimeFormat("en", { weekday: "long" }).format(now);
  const today = schedule.data?.data.filter((slot) => slot.day === day) ?? [];
  const metricValue = (value?: number) => value != null ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) + "%" : metrics.isError ? "Unavailable" : "Loading…";
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
  const nextDay = Array.from({ length: 6 }, (_, offset) => {
    const date = new Date(now);
    date.setDate(date.getDate() + offset + 1);
    return weekday.format(date);
  }).find((candidate) => schedule.data?.data.some((slot) => slot.day === candidate));
  const upcoming = !today.length && nextDay
    ? schedule.data?.data.filter((slot) => slot.day === nextDay) ?? []
    : today;
  const cards = [
    ...(student ? [
      { label: "Overall attendance", value: metricValue(metrics.data?.attendancePercentage), href: "/?view=attendance", icon: ClipboardCheck, detail: "View attendance" },
      { label: "Academic performance", value: metricValue(metrics.data?.overallScore), href: "/?view=performance", icon: BarChart3, detail: "View performance" },
    ] : representative ? [
      { label: "Attendance", value: "Class register", href: "/?view=attendance", icon: ClipboardCheck, detail: "Mark attendance" },
    ] : [
      { label: "Teaching sections", value: schedule.data ? new Set(schedule.data.data.map((slot) => slot.section)).size : "—", href: "/?view=timetable", icon: Users, detail: "View assignments" },
    ]),
    { label: "Classes today", value: schedule.isError ? "Unavailable" : schedule.data ? today.length : "—", href: "/?view=timetable", icon: CalendarDays, detail: "View timetable" },
    ...(!student ? [{ label: "Class updates", value: updateCount ?? "—", href: "/?view=updates", icon: Megaphone, detail: "Open class updates" }] : []),
  ];

  return (
    <section className="space-y-5 sm:space-y-6">
      <div className="overview-banner">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">Welcome, {user?.name.trim().split(/\s+/)[0]}</h1>
          {user?.class && <p className="mt-2 text-sm text-emerald-50/85 sm:text-base">{user.class}</p>}
        </div>
        <p className="overview-date"><CalendarDays size={17} aria-hidden="true" />{new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(now)}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map(({ label, value, href, icon: Icon, detail }) => (
          <Link key={label} href={href} className="overview-stat">
            <span className="overview-icon"><Icon size={21} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-muted-foreground">{label}</span>
              <strong className="block break-words text-2xl font-semibold leading-tight tracking-tight">{value}</strong>
            </span>
            <span className="overview-stat-action">{detail}<ChevronRight size={16} aria-hidden="true" /></span>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
        <section className="overview-panel">
          <div className="overview-panel-header">
            <h2><CalendarDays size={20} aria-hidden="true" /> Schedule</h2>
            <Link href="/?view=timetable">Full timetable <ArrowRight size={15} /></Link>
          </div>
          {schedule.isPending ? <p className="p-5 text-muted-foreground" role="status">Loading classes…</p> : schedule.isError ? (
            <button className="m-5 text-primary underline" onClick={() => schedule.refetch()}>Retry timetable</button>
          ) : upcoming.length ? <>
            <p className="border-b bg-muted/35 px-5 py-2 text-sm font-medium text-muted-foreground">
              {today.length ? "Today" : `Next teaching day · ${nextDay}`}
            </p>
            <ul className="divide-y px-5">
              {upcoming.map((slot) => <li key={slot._id} className="grid gap-1 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:items-center">
                <span className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />{slot.timeSlot}</span>
                <div className="min-w-0"><strong className="break-words font-semibold">{slot.subject.name}</strong><p className="break-words text-sm text-muted-foreground">{[slot.section, slot.room].filter(Boolean).join(" · ")}</p></div>
              </li>)}
            </ul>
          </> : <div className="overview-empty">
            <CalendarDays size={24} aria-hidden="true" />
            <p className="font-medium text-foreground">No classes on your timetable</p>
            <p className="text-sm">Scheduled classes will appear here.</p>
          </div>}
        </section>
        <section className="overview-panel">
          <div className="overview-panel-header">
            <h2><Megaphone size={20} aria-hidden="true" /> Recent updates</h2>
            <Link href="/?view=updates">View all <ArrowRight size={15} /></Link>
          </div>
          {feedError ? <button className="m-5 text-primary underline" onClick={onRefresh}>Retry updates</button> :
            updates.length ? <div className="overview-feed divide-y px-4">{updates.map((update) => <UpdateCard compact key={update.id} update={update} onRefresh={onRefresh} />)}</div> :
            <p className="p-5 text-muted-foreground">{updateCount === 0 ? "No class updates yet." : "Loading updates…"}</p>}
        </section>
      </div>
    </section>
  );
}
