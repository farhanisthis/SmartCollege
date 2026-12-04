import { Router, type Request, type Response, type NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import { randomUUID } from "node:crypto";
import { hash } from "bcrypt";
import { z } from "zod";
import { UserModel } from "../models/mongodb";
import { Section } from "../models/Section";
import { Subject } from "../models/Subject";
import { TimetableSlot } from "../models/Timetable";
import { getSection, sectionPattern, timeRange, weekdays } from "../lib/academics";

const router = Router();
const sectionCode = z.string().trim().toUpperCase().regex(sectionPattern, "Use 1–20 letters, digits or hyphens.");
const subjectCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9 -]{0,23}$/);
const label = z.string().trim().min(1).max(100);
const password = z.string().min(10).refine((value) => Buffer.byteLength(value) <= 72, "Passwords must fit within 72 bytes.");
const person = z.object({
  name: label,
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  role: z.enum(["student", "cr", "teacher"]),
  section: sectionCode.optional(),
  rollNumber: z.string().trim().max(40).optional(),
});
const subjectInput = z.object({
  section: sectionCode,
  code: subjectCode,
  name: label,
  type: z.enum(["theory", "lab"]),
  teacherId: z.string().max(100).optional(),
});
const slotInput = z.object({
  section: sectionCode,
  day: z.enum(weekdays),
  subjectCode,
  room: label,
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});

class AdminError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

router.use((req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ message: "Sign in to continue." });
  if (req.session.userRole !== "admin") return res.status(403).json({ message: "Administrator access is required." });
  next();
});

function handle(action: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void action(req, res).catch((error: unknown) => {
      if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        return res.status(400).json({ message: `${issue.path.join(".")}: ${issue.message}` });
      }
      if (error instanceof AdminError) return res.status(error.status).json({ message: error.message });
      if (typeof error === "object" && error && "code" in error && error.code === 11000) {
        return res.status(409).json({ message: "A record with those details already exists." });
      }
      next(error);
    });
  };
}

async function checkSection(section: string) {
  if (!await Section.exists({ code: section })) throw new AdminError(400, "Choose an existing class section.");
}

function objectId(id: string) {
  if (!isValidObjectId(id)) throw new AdminError(404, "Record not found.");
  return id;
}

router.get("/", handle(async (_req, res) => {
  const [sections, users, subjects, slots] = await Promise.all([
    Section.find().sort("code").lean(),
    UserModel.find({ role: { $in: ["cr", "teacher", "student"] } }).select("name username role class rollNumber").sort("name").lean(),
    Subject.find({ active: true }).sort("section code").lean(),
    TimetableSlot.find({ active: true }).sort("section day timeSlot").lean(),
  ]);
  const registered = new Set(sections.map((section) => section.code));
  const legacyCodes = [...new Set([
    ...users.filter((user) => user.role !== "teacher").map((user) => getSection(user.class)),
    ...subjects.map((subject) => subject.section),
    ...slots.map((slot) => slot.section),
  ])].filter((code): code is string => !!code && !registered.has(code) && sectionPattern.test(code));
  const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  res.json({
    sections: [...sections, ...legacyCodes.map((code) => ({ code, name: code, legacy: true }))],
    users: users.map((user) => ({ ...user, section: user.class === "Faculty" ? null : getSection(user.class) })),
    subjects,
    slots: slots.map((slot) => {
      const range = timeRange(slot.timeSlot);
      return { ...slot, start: range && clock(range[0]), end: range && clock(range[1]) };
    }),
  });
}));

router.put("/sections/:code", handle(async (req, res) => {
  const code = sectionCode.parse(req.params.code);
  const { name } = z.object({ name: label }).parse(req.body);
  const section = await Section.findOneAndUpdate({ code }, { $set: { name } }, { upsert: true, new: true });
  res.json(section);
}));

router.post("/users", handle(async (req, res) => {
  const { section, password: secret, ...data } = person.extend({ password }).parse(req.body);
  if (data.role !== "teacher" && !section) throw new AdminError(400, "Choose a class section for this account.");
  if (section) await checkSection(section);
  const user = await UserModel.create({ ...data, _id: randomUUID(), class: section || "Faculty", password: await hash(secret, 12) });
  res.status(201).json({ id: user.id });
}));

router.put("/users/:id", handle(async (req, res) => {
  const data = person.omit({ role: true }).extend({ password: password.optional() }).parse(req.body);
  const user = await UserModel.findOne({ _id: req.params.id, role: { $in: ["cr", "teacher", "student"] } });
  if (!user) throw new AdminError(404, "Account not found.");
  const { section, password: secret, ...details } = data;
  if (user.role !== "teacher" && !section) throw new AdminError(400, "Choose a class section for this account.");
  if (section) await checkSection(section);
  user.set({ ...details, class: section || "Faculty" });
  if (secret) user.password = await hash(secret, 12);
  await user.save();
  res.json({ id: user.id });
}));

async function overlapsTeacher(teacherId: string, section: string, code: string, day: string, range: [number, number], excludedId?: string) {
  const assigned = await Subject.find({ active: true, teacherId }).select("section code").lean();
  const pairs = [...assigned.map((subject) => ({ section: subject.section, subjectCode: subject.code })), { section, subjectCode: code }];
  const others = await TimetableSlot.find({ active: true, day, $or: pairs, ...(excludedId && { _id: { $ne: excludedId } }) }).lean();
  return others.some((slot) => overlaps(range, timeRange(slot.timeSlot)));
}

function overlaps(first: [number, number], second: [number, number] | null) {
  return second !== null && first[0] < second[1] && second[0] < first[1];
}

// Serialize scheduling and teacher changes in this API process so concurrent edits see previous writes.
let scheduleChanges: Promise<unknown> = Promise.resolve();
function scheduleChange(action: (req: Request, res: Response) => Promise<unknown>) {
  return handle((req, res) => {
    const write = scheduleChanges.then(() => action(req, res));
    scheduleChanges = write.catch(() => undefined);
    return write;
  });
}

router.post("/subjects", scheduleChange(async (req, res) => {
  const data = subjectInput.parse(req.body);
  await checkSection(data.section);
  if (data.teacherId && !await UserModel.exists({ _id: data.teacherId, role: "teacher" })) {
    throw new AdminError(400, "Choose an existing teacher.");
  }
  const subject = await Subject.create(data);
  res.status(201).json(subject);
}));

router.put("/subjects/:id", scheduleChange(async (req, res) => {
  const data = subjectInput.pick({ name: true, type: true, teacherId: true }).parse(req.body);
  const subject = await Subject.findOne({ _id: objectId(req.params.id), active: true });
  if (!subject) throw new AdminError(404, "Subject not found.");
  if (data.teacherId) {
    if (!await UserModel.exists({ _id: data.teacherId, role: "teacher" })) throw new AdminError(400, "Choose an existing teacher.");
    if (data.teacherId !== subject.teacherId) {
      const slots = await TimetableSlot.find({ active: true, section: subject.section, subjectCode: subject.code }).lean();
      for (const slot of slots) {
        const range = timeRange(slot.timeSlot);
        if (range && await overlapsTeacher(data.teacherId, subject.section, subject.code, slot.day, range, String(slot._id))) {
          throw new AdminError(409, "This teacher already has a class at one of the scheduled times.");
        }
      }
    }
  }
  subject.set({ name: data.name, type: data.type, teacherId: data.teacherId || undefined });
  await subject.save();
  res.json(subject);
}));

async function saveSlot(req: Request, res: Response) {
  const { start, end, ...details } = slotInput.parse(req.body);
  const id = req.params.id ? objectId(req.params.id) : undefined;
  const timeSlot = `${start} - ${end}`;
  const range = timeRange(timeSlot);
  if (!range) throw new AdminError(400, "End time must be later than start time.");
  await checkSection(details.section);
  const subject = await Subject.findOne({ active: true, section: details.section, code: details.subjectCode }).lean();
  if (!subject) throw new AdminError(400, "Choose a subject from this section.");
  const others = await TimetableSlot.find({ active: true, day: details.day, ...(id && { _id: { $ne: id } }) }).lean();
  if (others.some((slot) => (slot.section === details.section || slot.room?.toLowerCase() === details.room.toLowerCase()) && overlaps(range, timeRange(slot.timeSlot)))) {
    throw new AdminError(409, "The section or room already has a class during this time.");
  }
  if (subject.teacherId && await overlapsTeacher(subject.teacherId, details.section, details.subjectCode, details.day, range, id)) {
    throw new AdminError(409, "The assigned teacher already has a class during this time.");
  }
  const slot = id
    ? await TimetableSlot.findOneAndUpdate({ _id: id, active: true }, { $set: { ...details, timeSlot } }, { new: true, runValidators: true })
    : await TimetableSlot.create({ ...details, timeSlot });
  if (!slot) throw new AdminError(404, "Timetable entry not found.");
  res.status(id ? 200 : 201).json(slot);
}

router.post("/slots", scheduleChange(saveSlot));
router.put("/slots/:id", scheduleChange(saveSlot));
router.delete("/slots/:id", scheduleChange(async (req, res) => {
  if (!await TimetableSlot.findByIdAndDelete(objectId(req.params.id))) throw new AdminError(404, "Timetable entry not found.");
  res.sendStatus(204);
}));

export default router;
