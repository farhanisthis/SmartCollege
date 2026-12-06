import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const times = [
  "10:30 AM – 11:30 AM", "11:30 AM – 12:30 PM", "12:30 PM – 1:30 PM",
  "1:30 PM – 2:30 PM", "2:30 PM – 3:30 PM", "3:30 PM – 4:30 PM", "4:30 PM – 5:30 PM",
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

export default function TimetableDisplay() {
  const { user } = useAuth();
  const [section, setSection] = useState<keyof typeof schedules>(() =>
    /\bE2\b/i.test(user?.class || "") ? "E2" : "E1",
  );
  const rows = schedules[section];

  return (
    <section aria-label="Weekly timetable" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <CalendarDays aria-hidden="true" className="h-5 w-5 text-primary" /> Weekly timetable
        </h2>
        <div role="group" aria-label="Class section" className="flex gap-1">
          {(["E1", "E2"] as const).map((option) => (
            <Button key={option} type="button" aria-pressed={section === option}
              variant={section === option ? "default" : "outline"} onClick={() => setSection(option)}>
              {option}
            </Button>
          ))}
        </div>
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
                    {entry ? entry.split("|").map((label) => <span key={label} className="block">{label}</span>) : <span className="text-muted-foreground">—</span>}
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
