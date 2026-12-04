import TimetableDisplay from "@/components/timetable/timetable-display";
import { lazy, Suspense, useEffect, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { BarChart3, BookOpen, ClipboardList, Loader2, Megaphone, Plus, Search, StickyNote } from "lucide-react";
import Header from "@/components/layout/header";
import UpdateCard from "@/components/updates/update-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { useAuth } from "@/hooks/use-auth";
import { getApiUrl } from "@/lib/queryClient";
import type { DashboardStats, UpdateWithAuthor } from "@shared/schema";

const CreateUpdateModal = lazy(() => import("@/components/updates/create-update-modal"));
const PerformanceDashboard = lazy(() => import("./performance-dashboard"));
const PAGE_SIZE = 20;
const categories = [
  { value: "all", label: "All updates", icon: BookOpen },
  { value: "assignments", label: "Assignments", icon: ClipboardList },
  { value: "notes", label: "Notes", icon: StickyNote },
  { value: "presentations", label: "Presentations", icon: BarChart3 },
  { value: "general", label: "Announcements", icon: Megaphone },
];

export default function Dashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { socket, connected } = useWebSocket();
  const search = useSearch();
  const view = new URLSearchParams(search).get("view");
  const isTeacher = user?.role === "teacher";
  const showTimetable = view === "timetable" || (isTeacher && view !== "updates");
  const showPerformance = !isTeacher && view === "performance";
  const showUpdates = !showTimetable && !showPerformance;
  const [category, setCategory] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const isCR = user?.role === "cr";

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(searchInput.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["/api/updates"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
    };
    if (socket.connected) refresh();
    const events = ["connect", "update:new", "update:updated", "update:deleted"];
    events.forEach((event) => socket.on(event, refresh));
    return () => {
      events.forEach((event) => socket.off(event, refresh));
    };
  }, [socket, queryClient]);

  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ["/api/stats/dashboard"],
    enabled: showUpdates,
  });

  const feed = useInfiniteQuery<UpdateWithAuthor[]>({
    queryKey: ["/api/updates", category, searchQuery],
    enabled: showUpdates,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      });
      if (category !== "all") params.set("category", category);
      if (searchQuery) params.set("search", searchQuery);
      const response = await fetch(getApiUrl(`/api/updates?${params}`), {
        credentials: "include",
        signal,
      });
      if (!response.ok) throw new Error("Failed to load updates");
      return response.json();
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined,
  });
  const updates = Array.from(new Map(
    feed.data?.pages.flat().map((update) => [update.id, update]),
  ).values());

  const closeComposer = () => {
    setComposerOpen(false);
    setFiles([]);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#153d32] px-6 py-8 text-white sm:px-10 sm:py-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-36 -z-10 h-96 w-96 rounded-full border-[48px] border-white/5" />
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                {user?.class && !isTeacher && <p className="mb-3 text-sm font-medium text-emerald-100">{user.class}</p>}
                <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Your class workspace</h1>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-emerald-50/85 sm:text-base">
                  Find class announcements, coursework, and academic records in one place.
                </p>
              </div>
              {isCR && (
                <Button type="button" className="h-11 rounded-xl bg-white px-4 text-[#153d32] hover:bg-emerald-100" onClick={() => setComposerOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" /> New update
                </Button>
              )}
            </div>
          </section>

          <nav aria-label="Workspace" className="my-6 flex flex-wrap gap-2 border-b pb-3">
            <Button asChild variant={showUpdates ? "secondary" : "ghost"} className="rounded-xl">
              <Link href="/?view=updates" aria-current={showUpdates ? "page" : undefined}>Class updates</Link>
            </Button>
            {!isTeacher && <Button asChild variant={showPerformance ? "secondary" : "ghost"} className="rounded-xl">
              <Link href="/?view=performance" aria-current={showPerformance ? "page" : undefined}>Performance</Link>
            </Button>}
            <Button asChild variant={showTimetable ? "secondary" : "ghost"} className="rounded-xl">
              <Link href="/?view=timetable" aria-current={showTimetable ? "page" : undefined}>Timetable</Link>
            </Button>
          </nav>

          {showTimetable ? <TimetableDisplay /> : showPerformance ? (
            <Suspense fallback={<p role="status">Loading performance…</p>}>
              <PerformanceDashboard />
            </Suspense>
          ) : (
            <section
              aria-labelledby="updates-heading"
              onDragOver={isCR ? (event) => {
                if (event.dataTransfer.types.includes("Files")) event.preventDefault();
              } : undefined}
              onDrop={isCR ? (event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                setFiles(Array.from(event.dataTransfer.files));
                setComposerOpen(true);
              } : undefined}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 id="updates-heading" className="text-2xl font-semibold tracking-tight">Class updates</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{stats && `${stats.totalUpdates} total · ${stats.thisWeek} this week · `}{connected ? "Live updates on" : "Live updates unavailable"}</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="search" aria-label="Search class updates" placeholder="Search class updates" className="h-11 rounded-xl bg-card pl-9" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
                </div>
              </div>
              <div aria-label="Update categories" role="group" className="my-5 flex flex-wrap gap-2">
                {categories.map(({ value, label, icon: Icon }) => (
                  <Button key={value} type="button" variant={category === value ? "default" : "outline"} aria-pressed={category === value} className="rounded-full" onClick={() => setCategory(value)}>
                    <Icon aria-hidden="true" className="mr-2 h-4 w-4" /> {label}
                  </Button>
                ))}
              </div>

              {feed.isPending && <p role="status" className="flex items-center gap-2 py-8"><Loader2 className="h-4 w-4 animate-spin" /> Loading updates…</p>}
              {feed.isError && (
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
                  <p role="alert">We couldn’t load {feed.isFetchNextPageError ? "more updates" : "the latest updates"}.</p>
                  <Button variant="outline" onClick={() => feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch()} disabled={feed.isFetching}>Try again</Button>
                </div>
              )}
              {feed.isSuccess && updates.length === 0 && (
                <div className="rounded-2xl border border-dashed bg-card px-5 py-12 text-center">
                  <h3 className="font-semibold">{searchQuery || category !== "all" ? "No matching updates" : "No class updates yet"}</h3>
                  {(searchQuery || category !== "all") && (
                    <Button variant="link" onClick={() => { setSearchInput(""); setSearchQuery(""); setCategory("all"); }}>Clear filters</Button>
                  )}
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="updates-grid">
                {updates.map((update) => <UpdateCard key={update.id} update={update} onRefresh={feed.refetch} />)}
              </div>
              {feed.hasNextPage && !feed.isFetchNextPageError && (
                <div className="mt-6 text-center">
                  <Button variant="outline" onClick={() => feed.fetchNextPage()} disabled={feed.isFetching}>
                    {feed.isFetchingNextPage ? "Loading…" : "Load more updates"}
                  </Button>
                </div>
              )}
            </section>
          )}
        </main>
        {isCR && composerOpen && (
          <Suspense fallback={<p className="fixed bottom-4 right-4 rounded-xl border bg-card p-3" role="status">Opening composer…</p>}>
            <CreateUpdateModal isOpen={composerOpen} onClose={closeComposer} preloadedFiles={files} onSuccess={() => {
              void queryClient.invalidateQueries({ queryKey: ["/api/updates"] });
              void queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
              closeComposer();
            }} />
          </Suspense>
        )}
      </div>
    </ErrorBoundary>
  );
}
