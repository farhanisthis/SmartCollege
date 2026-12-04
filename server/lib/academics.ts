import { UserModel } from "../models/mongodb";
import { Subject } from "../models/Subject";
import { TimetableSlot } from "../models/Timetable";

export const sectionPattern = /^[A-Z0-9][A-Z0-9-]{0,19}$/;
export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function getSection(className: string): string | null {
  const value = className.trim().toUpperCase();
  return sectionPattern.test(value) ? value : value.match(/\b(E1|E2|M1|M2)\b/)?.[1] ?? null;
}

export function sectionRoster(section: string) {
  return { role: "student", class: { $regex: `(?:^|\\s)${section}(?:$|\\s)`, $options: "i" } };
}

export function timeRange(value: string): [number, number] | null {
  const parts = value.split(/\s*[-–—]\s*/);
  if (parts.length !== 2) return null;
  const [start, end] = parts.map((part) => {
    const match = part.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (!match) return NaN;
    const [, rawHour, rawMinute, period] = match;
    let hour = Number(rawHour);
    const minute = Number(rawMinute);
    if (minute > 59 || (period ? hour < 1 || hour > 12 : hour > 23)) return NaN;
    if (period) hour = hour % 12 + (period.toUpperCase() === "PM" ? 12 : 0);
    return hour * 60 + minute;
  });
  return Number.isFinite(start) && Number.isFinite(end) && start < end ? [start, end] : null;
}

export async function readTimetable(section?: string, teacherId?: string) {
  const subjects = await Subject.find({ active: true, ...(section && { section }), ...(teacherId && { teacherId }) }).lean();
  const byKey = new Map(subjects.map((subject) => [`${subject.section}/${subject.code}`, subject]));
  const teachers = await UserModel.find({ _id: { $in: subjects.flatMap((subject) => subject.teacherId ? [subject.teacherId] : []) }, role: "teacher" })
    .select("name").lean();
  const teacherNames = new Map(teachers.map((teacher) => [teacher._id, teacher.name]));
  const slots = await TimetableSlot.find({ active: true, ...(section && { section }) }).lean();
  return slots.flatMap((slot) => {
    const subject = byKey.get(`${slot.section}/${slot.subjectCode}`);
    if (!subject) return [];
    return [{ ...slot, subject, teacherName: subject.teacherId ? teacherNames.get(subject.teacherId) : undefined }];
  }).sort((a, b) =>
    weekdays.indexOf(a.day as typeof weekdays[number]) - weekdays.indexOf(b.day as typeof weekdays[number]) ||
    (timeRange(a.timeSlot)?.[0] ?? 0) - (timeRange(b.timeSlot)?.[0] ?? 0),
  );
}
