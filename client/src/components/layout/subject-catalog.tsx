import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";

type Subject = { _id: string; code: string; name: string; type: string };

export function SubjectCatalog() {
  const { user } = useAuth();
  const query = useQuery<{ data: Subject[] }>({
    queryKey: ["/api/subjects", user?.id, user?.class],
    queryFn: async () => (await apiRequest("GET", "/api/subjects")).json(),
    staleTime: 0,
  });
  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Subjects</h1>
        {user?.class && <p className="text-muted-foreground">{user.class}</p>}
      </div>
      {query.isPending && <p role="status">Loading subjects…</p>}
      {query.isError && <div role="alert">Could not load subjects. <Button variant="outline" onClick={() => query.refetch()}>Try again</Button></div>}
      {query.data?.data.length === 0 && <p>No subjects are assigned to your section.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {query.data?.data.map((subject) => (
          <li key={subject._id} className="academic-panel">
            <BookOpen aria-hidden="true" className="mb-3 h-5 w-5 text-primary" />
            <h2 className="font-semibold">{subject.name}</h2>
            <p className="text-sm capitalize text-muted-foreground">{subject.code} · {subject.type}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
