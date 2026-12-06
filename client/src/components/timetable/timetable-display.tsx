import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getApiUrl } from "@/lib/queryClient";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const timetableUrl = "https://ttdm.netlify.app/";

type Slot = {
  _id: string;
  section: string;
  day: string;
  timeSlot: string;
  room: string;
  subject: { code: string; name: string };
  teacherName?: string;
};

export default function TimetableDisplay() {
  const timetable = useQuery({
    queryKey: ["/api/timetable"],
    staleTime: 0,
    queryFn: async () => {
      const response = await fetch(getApiUrl("/api/timetable"), { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Timetable could not be loaded.");
      return data as { data: Slot[]; sectionName?: string };
    },
  });

  return (
    <section aria-labelledby="timetable-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="timetable-title" className="flex items-center gap-2 text-2xl font-semibold"><CalendarDays className="h-5 w-5 text-primary" /> Weekly timetable</h2>
        <Button asChild variant="outline">
          <a href={timetableUrl} target="_blank" rel="noopener noreferrer">
            Open timetable in new tab <ExternalLink aria-hidden="true" className="ml-2 h-4 w-4" />
          </a>
        </Button>
      </div>
      <iframe
        title="TTDM weekly timetable"
        src={timetableUrl}
        className="block h-[75dvh] min-h-[480px] w-full rounded-xl border bg-card"
        referrerPolicy="no-referrer"
      />
      <h3 className="pt-3 text-xl font-semibold">{timetable.data?.sectionName ? `SmartCollege schedule · ${timetable.data.sectionName}` : "SmartCollege schedule"}</h3>
      {timetable.isPending && <p role="status">Loading timetable…</p>}
      {timetable.isError && <div role="alert" className="rounded-xl border bg-card p-4">{timetable.error.message} <Button variant="outline" onClick={() => timetable.refetch()}>Try again</Button></div>}
      {timetable.isSuccess && !timetable.data.data.length && <p className="rounded-xl border bg-card p-5 text-muted-foreground">No classes are scheduled yet.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {weekdays.map((day) => {
          const slots = timetable.data?.data.filter((slot) => slot.day === day) || [];
          if (!slots.length) return null;
          return <section key={day} className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 font-semibold">{day}</h3>
            <ul className="divide-y">{slots.map((slot) => (
              <li key={slot._id} className="space-y-1 py-3">
                <p className="font-medium">{slot.subject.name}</p>
                <p className="text-sm text-muted-foreground">{[slot.subject.code, slot.section, slot.teacherName].filter(Boolean).join(" · ")}</p>
                <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> {slot.timeSlot}</span>
                  {slot.room && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {slot.room}</span>}
                </p>
              </li>
            ))}</ul>
          </section>;
        })}
      </div>
    </section>
  );
}
