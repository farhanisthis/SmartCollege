import { cloneElement, useId, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { Redirect, useSearch, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, GraduationCap, LayoutGrid, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getApiUrl } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

type Section = { code: string; name: string; legacy?: boolean };
type Person = { _id: string; name: string; username: string; role: "cr" | "student" | "teacher"; class: string; section?: string; rollNumber?: string };
type Subject = { _id: string; section: string; code: string; name: string; type: "theory" | "lab"; teacherId?: string };
type Slot = { _id: string; section: string; subjectCode: string; day: string; timeSlot: string; room: string; start?: string; end?: string };
type Records = { sections: Section[]; users: Person[]; subjects: Subject[]; slots: Slot[] };
type Save = { path: string; method: string; data?: Record<string, string> };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const roleNames = { cr: "Class representative", student: "Student", teacher: "Teacher" };

async function adminRequest<T>(path = "", method = "GET", data?: Record<string, string>): Promise<T> {
  const response = await fetch(getApiUrl(`/api/admin${path}`), {
    method,
    credentials: "include",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || "The request failed. Try again.");
  return body;
}

const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <div className="grid gap-1.5 text-sm font-medium"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>;
}

function SectionOptions({ sections }: { sections: Section[] }) {
  return <>{sections.map((section) => <option key={section.code} value={section.code}>{section.name} ({section.code})</option>)}</>;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border bg-card p-4 sm:p-6"><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</section>;
}

function Row({ title, detail, actions }: { title: string; detail: string; actions: ReactNode }) {
  return <li className="flex flex-wrap items-center justify-between gap-2 border-b py-3 last:border-b-0">
    <div className="min-w-0"><p className="break-words font-medium">{title}</p><p className="break-words text-sm text-muted-foreground">{detail}</p></div>
    <div className="flex gap-2">{actions}</div>
  </li>;
}

export default function AdminPage() {
  const { user } = useAuth();
  if (user?.role !== "admin") return <Redirect to="/" replace />;
  return <AdminWorkspace />;
}

function AdminWorkspace() {
  const [, navigate] = useLocation();
  const search = new URLSearchParams(useSearch());
  const requestedView = search.get("view");
  const view = requestedView && ["people", "sections", "subjects", "timetable"].includes(requestedView) ? requestedView : "overview";
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "records"], queryFn: () => adminRequest<Records>() });
  const [editingSection, setEditingSection] = useState<Section>();
  const [editingUser, setEditingUser] = useState<Person>();
  const [editingSubject, setEditingSubject] = useState<Subject>();
  const [editingSlot, setEditingSlot] = useState<Slot>();
  const [slotSection, setSlotSection] = useState("");
  const [message, setMessage] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const save = useMutation({
    mutationFn: ({ path, method, data }: Save) => adminRequest(path, method, data),
    onSuccess: async () => {
      setEditingSection(undefined);
      setEditingUser(undefined);
      setEditingSubject(undefined);
      setEditingSlot(undefined);
      setSlotSection("");
      setMessage("Changes saved.");
      setFormVersion((version) => version + 1);
      await cache.invalidateQueries({ queryKey: ["admin", "records"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>, toRequest: (data: Record<string, string>) => Save) {
    event.preventDefault();
    setMessage("");
    const data = Object.fromEntries(Array.from(new FormData(event.currentTarget), ([key, value]) => [key, String(value)]));
    for (const key of ["section", "password"]) if (!data[key]) delete data[key];
    save.mutate(toRequest(data));
  }

  const { sections = [], users = [], subjects = [], slots = [] } = query.data || {};
  const registered = sections.filter((section) => !section.legacy);
  const teachers = users.filter((person) => person.role === "teacher");
  const teacherName = (id?: string) => teachers.find((teacher) => teacher._id === id)?.name || "Unassigned";
  const subjectName = (slot: Slot) => subjects.find((subject) => subject.code === slot.subjectCode && subject.section === slot.section)?.name || slot.subjectCode;
  const layout = "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]";
  const form = "grid gap-3";
  const saveButton = (label: string) => <Button type="submit" disabled={save.isPending} className="justify-self-start">{save.isPending ? "Saving…" : label}</Button>;
  return (
    <>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <section className="py-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Academic administration</h1>
          <p className="mt-3 text-muted-foreground">Manage class sections, accounts, teaching assignments, and the weekly timetable.</p>
        </section>
        {query.isPending && <p role="status">Loading academic records…</p>}
        {query.isError && <div role="alert" className="rounded-xl border bg-card p-4">{query.error.message} <Button variant="outline" onClick={() => query.refetch()}>Try again</Button></div>}
        {message && <p role="status" className="rounded-xl border bg-card p-3">{message}</p>}
        {save.isError && <p role="alert" className="rounded-xl border border-destructive bg-card p-3 text-destructive">{save.error.message}</p>}
        {query.data && (
          <Tabs value={view} onValueChange={(value) => { save.reset(); setMessage(""); navigate(value === "overview" ? "/admin" : "/admin?view=" + value); }}>
            <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="sections"><LayoutGrid className="mr-2 h-4 w-4" /> Sections</TabsTrigger>
              <TabsTrigger value="people"><Users className="mr-2 h-4 w-4" /> People</TabsTrigger>
              <TabsTrigger value="subjects"><GraduationCap className="mr-2 h-4 w-4" /> Subjects</TabsTrigger>
              <TabsTrigger value="timetable"><CalendarDays className="mr-2 h-4 w-4" /> Timetable</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="space-y-5">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[
                  { label: "People", value: "people", count: users.length, icon: Users },
                  { label: "Sections", value: "sections", count: sections.length, icon: LayoutGrid },
                  { label: "Subjects", value: "subjects", count: subjects.length, icon: GraduationCap },
                  { label: "Timetable", value: "timetable", count: slots.length, icon: CalendarDays },
                ].map(({ label, value, count, icon: Icon }) => (
                  <button key={value} type="button" className="academic-metric text-left" onClick={() => navigate("/admin?view=" + value)}>
                    <Icon className="mb-3 h-5 w-5 text-primary" />
                    <span className="block text-sm">{label}</span><strong className="text-3xl">{count}</strong>
                  </button>
                ))}
              </div>
              <Panel title="Today’s schedule">
                {(() => {
                  const day = new Intl.DateTimeFormat("en", { weekday: "long" }).format(new Date());
                  const today = slots.filter((slot) => slot.day === day).sort((a, b) => (a.start || "").localeCompare(b.start || ""));
                  return today.length ? <ul>{today.map((slot) =>
                    <Row key={slot._id} title={subjectName(slot)} detail={[slot.timeSlot, slot.section, slot.room].filter(Boolean).join(" · ")} actions={null} />
                  )}</ul> : <p className="text-muted-foreground">No classes scheduled today.</p>;
                })()}
              </Panel>
            </TabsContent>
            <TabsContent value="sections" className={layout}>
              <Panel title={editingSection ? "Edit section" : "Add a section"}>
                <form key={editingSection?.code || formVersion} className={form} onSubmit={(event) => submit(event, ({ code, name }) => ({ path: `/sections/${encodeURIComponent(editingSection?.code || code)}`, method: "PUT", data: { name } }))}>
                  <Field label="Section code"><Input name="code" required maxLength={20} defaultValue={editingSection?.code} readOnly={!!editingSection} placeholder="CS-A" /></Field>
                  <Field label="Section name"><Input name="name" required maxLength={100} defaultValue={editingSection?.name} placeholder="Computer Science A" /></Field>
                  <div className="flex gap-2">{saveButton(editingSection ? "Save section" : "Add section")}{editingSection && <Button type="button" variant="outline" onClick={() => setEditingSection(undefined)}>Cancel</Button>}</div>
                </form>
              </Panel>
              <Panel title="Class sections">
                {sections.length === 0 && <p className="text-muted-foreground">Add the first section to get started.</p>}
                <ul>{sections.map((section) => <Row key={section.code} title={section.name} detail={section.legacy ? `${section.code} · Existing data, register to manage` : section.code}
                  actions={<Button size="sm" variant="outline" onClick={() => setEditingSection(section)}>{section.legacy ? "Register" : "Edit"}</Button>} />)}</ul>
              </Panel>
            </TabsContent>
            <TabsContent value="people" className={layout}>
              <Panel title={editingUser ? "Edit account" : "Add an account"}>
                <form key={editingUser?._id || formVersion} className={form} onSubmit={(event) => submit(event, (data) => editingUser ? { path: `/users/${editingUser._id}`, method: "PUT", data } : { path: "/users", method: "POST", data })}>
                  <Field label="Full name"><Input name="name" required defaultValue={editingUser?.name} /></Field>
                  <Field label="Username"><Input name="username" required minLength={3} defaultValue={editingUser?.username} autoComplete="off" /></Field>
                  {editingUser ? <p className="text-sm text-muted-foreground">{roleNames[editingUser.role]}</p> : (
                    <Field label="Role"><select className={selectClass} name="role" defaultValue="student"><option value="student">Student</option><option value="cr">Class representative</option><option value="teacher">Teacher</option></select></Field>
                  )}
                  <Field label="Class section"><select className={selectClass} name="section" defaultValue={editingUser?.section || ""}><option value="">Faculty (teachers only)</option><SectionOptions sections={registered} /></select></Field>
                  <Field label="Roll number (optional)"><Input name="rollNumber" defaultValue={editingUser?.rollNumber} /></Field>
                  <Field label={editingUser ? "New password (optional)" : "Initial password"}><Input name="password" type="password" autoComplete="new-password" minLength={10} required={!editingUser} /></Field>
                  <div className="flex gap-2">{saveButton(editingUser ? "Save account" : "Add account")}{editingUser && <Button type="button" variant="outline" onClick={() => setEditingUser(undefined)}>Cancel</Button>}</div>
                </form>
              </Panel>
              <Panel title="People">
                {users.length === 0 && <p className="text-muted-foreground">No accounts yet.</p>}
                <ul>{users.map((person) => <Row key={person._id} title={person.name} detail={`${roleNames[person.role]} · @${person.username} · ${person.class}`}
                  actions={<Button size="sm" variant="outline" onClick={() => setEditingUser(person)}>Edit</Button>} />)}</ul>
              </Panel>
            </TabsContent>
            <TabsContent value="subjects" className={layout}>
              <Panel title={editingSubject ? "Edit subject and teacher" : "Add a subject"}>
                <form key={editingSubject?._id || formVersion} className={form} onSubmit={(event) => submit(event, (data) => editingSubject ? { path: `/subjects/${editingSubject._id}`, method: "PUT", data } : { path: "/subjects", method: "POST", data })}>
                  {editingSubject ? <p className="text-sm text-muted-foreground">{editingSubject.section} · {editingSubject.code}</p> : (
                    <>
                      <Field label="Class section"><select className={selectClass} name="section" required defaultValue=""><option value="">Choose a section</option><SectionOptions sections={registered} /></select></Field>
                      <Field label="Subject code"><Input name="code" required maxLength={24} placeholder="CS301" /></Field>
                    </>
                  )}
                  <Field label="Subject name"><Input name="name" required defaultValue={editingSubject?.name} /></Field>
                  <Field label="Subject type"><select className={selectClass} name="type" defaultValue={editingSubject?.type || "theory"}><option value="theory">Theory</option><option value="lab">Lab</option></select></Field>
                  <Field label="Assigned teacher"><select className={selectClass} name="teacherId" defaultValue={editingSubject?.teacherId || ""}><option value="">Unassigned</option>{teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name} (@{teacher.username})</option>)}</select></Field>
                  <div className="flex gap-2">{saveButton(editingSubject ? "Save subject" : "Add subject")}{editingSubject && <Button type="button" variant="outline" onClick={() => setEditingSubject(undefined)}>Cancel</Button>}</div>
                </form>
              </Panel>
              <Panel title="Subjects and teaching assignments">
                {subjects.length === 0 && <p className="text-muted-foreground">No subjects yet.</p>}
                <ul>{subjects.map((subject) => <Row key={subject._id} title={subject.name} detail={`${subject.section} · ${subject.code} · ${teacherName(subject.teacherId)}`}
                  actions={<Button size="sm" variant="outline" onClick={() => setEditingSubject(subject)}>Edit</Button>} />)}</ul>
              </Panel>
            </TabsContent>
            <TabsContent value="timetable" className={layout}>
              <Panel title={editingSlot ? "Edit timetable entry" : "Schedule a class"}>
                <form key={editingSlot?._id || formVersion} className={form} onSubmit={(event) => submit(event, (data) => editingSlot ? { path: `/slots/${editingSlot._id}`, method: "PUT", data } : { path: "/slots", method: "POST", data })}>
                  <Field label="Class section"><select className={selectClass} name="section" required value={slotSection} onChange={(event) => setSlotSection(event.target.value)}><option value="">Choose a section</option><SectionOptions sections={registered} /></select></Field>
                  <Field label="Subject"><select className={selectClass} name="subjectCode" key={slotSection} required defaultValue={editingSlot?.section === slotSection ? editingSlot.subjectCode : ""}><option value="">Choose a subject</option>{subjects.filter((subject) => subject.section === slotSection).map((subject) => <option key={subject._id} value={subject.code}>{subject.name} ({subject.code})</option>)}</select></Field>
                  <Field label="Day"><select className={selectClass} name="day" defaultValue={editingSlot?.day || "Monday"}>{days.map((day) => <option key={day}>{day}</option>)}</select></Field>
                  <div className="grid grid-cols-2 gap-2"><Field label="Start time"><Input name="start" type="time" required defaultValue={editingSlot?.start} /></Field><Field label="End time"><Input name="end" type="time" required defaultValue={editingSlot?.end} /></Field></div>
                  <Field label="Room"><Input name="room" required defaultValue={editingSlot?.room} /></Field>
                  <div className="flex gap-2">{saveButton(editingSlot ? "Save timetable entry" : "Schedule class")}{editingSlot && <Button type="button" variant="outline" onClick={() => { setEditingSlot(undefined); setSlotSection(""); }}>Cancel</Button>}</div>
                </form>
              </Panel>
              <Panel title="Scheduled classes">
                {slots.length === 0 && <p className="text-muted-foreground">No classes scheduled.</p>}
                <ul>{slots.map((slot) => <Row key={slot._id} title={subjectName(slot)} detail={`${slot.section} · ${slot.day} · ${slot.timeSlot} · ${slot.room}`}
                  actions={<><Button size="sm" variant="outline" onClick={() => { setEditingSlot(slot); setSlotSection(slot.section); }}>Edit</Button><Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => {
                    if (window.confirm(`Remove ${subjectName(slot)} from the ${slot.day} timetable?`)) {
                      setMessage("");
                      save.mutate({ path: `/slots/${slot._id}`, method: "DELETE" });
                    }
                  }}>Remove</Button></>} />)}</ul>
              </Panel>
            </TabsContent>
          </Tabs>
        )}
      </main>
    </>
  );
}
