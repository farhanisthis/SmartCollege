import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { getApiUrl } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const times = [
  "10:30 AM â€“ 11:30 AM", "11:30 AM â€“ 12:30 PM", "12:30 PM â€“ 1:30 PM",
  "1:30 PM â€“ 2:30 PM", "2:30 PM â€“ 3:30 PM", "3:30 PM â€“ 4:30 PM", "4:30 PM â€“ 5:30 PM",
];

// TTDM schedule data from https://ttdm.netlify.app/, ordered by time and weekday.
const schedules = {
  E1: [
    ["", "", "", "", "SE LAB 4", ""],
    ["PD", "ED", "PD", "SE LAB 4", "Java", "SE"],
    ["DS 514|AI LAB 3", "DS LAB 4|AI 515", "Java", "DS LAB 4|AI 515", "DS 514|AI 515", "DS 514|AI LAB 3"],
    ["SE", "Java", "DM", "Break", "Break", "Java Lab 4"],
    ["Break", "Break", "Break", "Java", "DM", "Break"],
    ["ED", "DM", "SE", "DM", "ED", "ED"],
    ["Java Lab 4", "SE LAB 4", "Java Lab 4", "SE", "Java Lab 4", "SE LAB 4"],
  ],
  E2: [
    ["SE", "", "", "", "", ""],
    ["ED", "SE", "SE", "SE", "PD", "DM"],
    ["IDS 514|AI Lab 3", "IDS Lab 4|AI 515", "Java", "IDS Lab 4|AI 515", "IDS 514|AI 515", "IDS 514|AI Lab 3"],
    ["Break", "Break", "Break", "Break", "Break", "Break"],
    ["DM", "DM", "PD", "DM", "Java Lab 4", "SE Lab 4"],
    ["SE Lab 4", "Java Lab 4", "SE Lab 4", "Java Lab 4", "SE Lab 4", "Java Lab 4"],
    ["Java", "ED", "ED", "Java", "Java", "ED"],
  ],
};

function ReferenceTimetable({ section }: { section: keyof typeof schedules }) {
  const rows = schedules[section];

  return (
    <section aria-label="TTDM reference timetable" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <CalendarDays aria-hidden="true" className="h-5 w-5 text-primary" /> TTDM reference timetable
        </h2>
        <span className="rounded-md bg-secondary px-3 py-1 text-sm font-medium">{section}</span>
      </div>

      <div className="hidden rounded-xl border bg-card lg:block">
        <table className="w-full table-fixed border-collapse text-sm" aria-label={`${section} weekly timetable`}>
          <thead className="bg-muted">
            <tr>
              <th scope="col" className="w-40 p-3 text-left">Time</th>
              {days.map((day) => <th scope="col" key={day} className="p-3 text-left">{day}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={times[index]} className="border-t">
                <th scope="row" className="p-3 text-left text-xs font-medium text-muted-foreground">{times[index]}</th>
                {row.map((entry, dayIndex) => (
                  <td key={days[dayIndex]} className="break-words p-3 align-top">
                    {entry ? entry.split("|").map((label) => <span key={label} className="block">{label}</span>) : <span className="text-muted-foreground">â€”</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {days.map((day, dayIndex) => (
          <section key={day} className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">{day}</h3>
            <ul className="mt-2 divide-y">
              {rows.map((row, index) => row[dayIndex] && (
                <li key={times[index]} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="text-muted-foreground">{times[index]}</span>
                  <span>{row[dayIndex].split("|").join(" / ")}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

type AcademicSlot = {
  _id: string;
  section: string;
  day: string;
  timeSlot: string;
  room?: string;
  subjectCode: string;
  subject: { name: string };
  teacherName?: string;
};

export default function TimetableDisplay() {
  const { user } = useAuth();
  const match = user?.role === "student" || user?.role === "cr"
    ? user.class?.match(/\b(E1|E2)\b/i)?.[1].toUpperCase()
    : undefined;
  const referenceSection = match === "E1" || match === "E2" ? match : undefined;
  const [selectedDay, setSelectedDay] = useState(() => new Intl.DateTimeFormat("en", { weekday: "long" }).format(new Date()));
  const [mode, setMode] = useState<"week" | "day">("week");
  const timetable = useQuery<{ data: AcademicSlot[]; sectionName?: string }>({
    queryKey: ["/api/timetable", user?.id, user?.class, user?.role],
    queryFn: async () => {
      const response = await fetch(getApiUrl("/api/timetable"), { credentials: "include" });
      if (!response.ok) throw new Error("Could not load the academic timetable.");
      return response.json();
    },
    enabled: !!user && !referenceSection,
    staleTime: 0,
  });

  if (referenceSection) return <ReferenceTimetable section={referenceSection} />;

  return (
    <section aria-label="Academic timetable" className="min-w-0 space-y-4">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">
        <CalendarDays aria-hidden="true" className="h-5 w-5 text-primary" />
        {user?.role === "teacher" ? "Teaching timetable" : "Academic timetable"}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <Button aria-pressed={mode === "week"} variant={mode === "week" ? "default" : "outline"} onClick={() => setMode("week")}>Week</Button>
        <Button aria-pressed={mode === "day"} variant={mode === "day" ? "default" : "outline"} onClick={() => setMode("day")}>Day</Button>
        {mode === "day" && <select aria-label="Day of week" className="rounded-md border bg-card p-2 text-sm" value={selectedDay} onChange={(event) => setSelectedDay(event.target.value)}>
          {[...days, "Sunday"].map((day) => <option key={day}>{day}</option>)}
        </select>}
      </div>
      {timetable.data?.sectionName && <p className="text-muted-foreground">{timetable.data.sectionName}</p>}
      {timetable.isPending && <p role="status">Loading timetable…</p>}
      {timetable.isError && <div role="alert">
        Could not load the academic timetable. <Button variant="outline" onClick={() => timetable.refetch()}>Retry</Button>
      </div>}
      {timetable.data && !timetable.data.data.some((slot) => mode === "week" || slot.day === selectedDay) && <p>No classes scheduled.</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {(mode === "week" ? days : [selectedDay]).map((day) => {
          const slots = timetable.data?.data.filter((slot) => slot.day === day);
          if (!slots?.length) return null;
          return (
            <section key={day} className="min-w-0 rounded-xl border bg-card p-4">
              <h3 className="font-semibold">{day}</h3>
              <ul className="mt-2 divide-y">
                {slots.map((slot) => (
                  <li key={slot._id} className="break-words py-2 text-sm">
                    <p className="font-medium">{slot.subjectCode} · {slot.subject.name}</p>
                    <p className="text-muted-foreground">
                      {[slot.timeSlot, slot.room, user?.role === "teacher" ? slot.section : slot.teacherName].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
