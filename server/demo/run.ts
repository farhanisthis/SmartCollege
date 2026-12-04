import { spawn } from "node:child_process";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { hash } from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  AssignmentSubmissionModel, AttendanceModel, FileModel, PerformanceMetricsModel,
  PresentationModel, UpdateModel, UserModel,
} from "../models/mongodb";
import { Section } from "../models/Section";
import { Subject } from "../models/Subject";
import { TimetableSlot } from "../models/Timetable";
import { weekdays } from "../lib/academics";

const mainSection = "CS-A";
const otherSection = "CS-B";
const port = process.env.DEMO_PORT || "10000";
const dayLength = 86_400_000;

async function seed(uploads: string) {
  const people = [
    { _id: "demo-admin", username: "admin", password: "AdminDemo2026", name: "Morgan Rao", role: "admin", class: "Administration" },
    { _id: "demo-student", username: "student", password: "StudentDemo2026", name: "Avery Patel", role: "student", class: mainSection, enrollment: "CS-A-001", rollNumber: "01" },
    { _id: "demo-cr", username: "representative", password: "RepDemo2026", name: "Jamie Shah", role: "cr", class: mainSection },
    { _id: "demo-teacher", username: "teacher", password: "TeacherDemo2026", name: "Priya Kumar", role: "teacher", class: "Faculty" },
    { _id: "demo-teacher-2", username: "teacher.lab", password: "LabDemo2026", name: "Sam Nair", role: "teacher", class: "Faculty" },
    { _id: "demo-student-2", username: "student.alex", password: "StudentDemo2026", name: "Alex Roy", role: "student", class: mainSection, enrollment: "CS-A-002", rollNumber: "02" },
    { _id: "demo-student-3", username: "student.riley", password: "StudentDemo2026", name: "Riley Das", role: "student", class: otherSection, enrollment: "CS-B-001", rollNumber: "01" },
    { _id: "demo-cr-2", username: "representative.b", password: "RepDemo2026", name: "Taylor Sen", role: "cr", class: otherSection },
  ];
  await UserModel.insertMany(await Promise.all(people.map(async (person) => ({ ...person, password: await hash(person.password, 10) }))));
  await Section.insertMany([
    { code: mainSection, name: "Computer Science A" },
    { code: otherSection, name: "Computer Science B" },
  ]);
  await Subject.insertMany([
    { section: mainSection, code: "DB301", name: "Database Design", type: "theory", teacherId: "demo-teacher" },
    { section: mainSection, code: "DS302", name: "Data Structures", type: "theory", teacherId: "demo-teacher" },
    { section: mainSection, code: "WEBL", name: "Web Development Lab", type: "lab", teacherId: "demo-teacher-2" },
    { section: otherSection, code: "DB301", name: "Database Design", type: "theory", teacherId: "demo-teacher" },
    { section: otherSection, code: "WEBL", name: "Web Development Lab", type: "lab", teacherId: "demo-teacher-2" },
  ]);
  await TimetableSlot.insertMany(weekdays.flatMap((day, index) => [
    { section: mainSection, day, timeSlot: "09:00 - 10:00", subjectCode: index % 2 ? "DS302" : "DB301", room: "Room 204" },
    { section: mainSection, day, timeSlot: "10:30 - 11:30", subjectCode: "WEBL", room: "Lab 2" },
    { section: otherSection, day, timeSlot: "11:30 - 12:30", subjectCode: "DB301", room: "Room 204" },
    { section: otherSection, day, timeSlot: "13:00 - 14:00", subjectCode: "WEBL", room: "Lab 2" },
  ]));

  const now = Date.now();
  await UpdateModel.insertMany([
    { _id: "demo-assignment", title: "Database design assignment", content: "Submit an entity relationship diagram and a short explanation of your design choices.", category: "assignments", subject: "Database Design", dueDate: new Date(now + 4 * dayLength) },
    { _id: "demo-notes", title: "Data structures revision notes", content: "Review trees, graph traversal and time complexity. The attached study guide includes practice questions.", category: "notes", subject: "Data Structures" },
    { _id: "demo-presentation", title: "Project presentations", content: "Bring your slides and a short demo. Each group has ten minutes for the presentation and questions.", category: "presentations", subject: "Web Development Lab", dueDate: new Date(now + 6 * dayLength) },
    { _id: "demo-announcement", title: "Lab room change", content: "The class will meet in Lab 2 this week.", category: "general" },
    { _id: "demo-assignment-open", title: "Graph traversal practice", content: "Compare breadth-first and depth-first traversal on the sample graph from class.", category: "assignments", subject: "Data Structures", dueDate: new Date(now + 7 * dayLength) },
  ].map((item, index) => ({ ...item, authorId: "demo-cr", createdAt: new Date(now - index * dayLength) })));

  const studyGuide = "Data structures revision\n\n1. Compare breadth-first and depth-first traversal.\n2. Explain when a balanced tree improves search performance.\n";
  await writeFile(join(uploads, "demo-study-guide.txt"), studyGuide);
  await FileModel.create({ _id: "demo-file", updateId: "demo-notes", filename: "demo-study-guide.txt", originalName: "Study guide.txt", mimeType: "text/plain", size: Buffer.byteLength(studyGuide) });

  const students = [
    { id: "demo-student", section: mainSection },
    { id: "demo-student-2", section: mainSection },
    { id: "demo-student-3", section: otherSection },
  ];
  const baseDate = new Date();
  baseDate.setUTCHours(0, 0, 0, 0);
  const priorDays = Array.from({ length: 8 }, (_, index) => new Date(baseDate.getTime() - index * dayLength)).filter((date) => date.getUTCDay() !== 0);
  await AttendanceModel.insertMany(students.flatMap(({ id, section }, studentIndex) => priorDays.flatMap((date, index) => {
    const theory = section === mainSection && (date.getUTCDay() - 1) % 2 === 1 ? "DS302" : "DB301";
    return [theory, "WEBL"].map((subject, subjectIndex) => ({
      _id: `demo-attendance-${studentIndex}-${index}-${subjectIndex}`,
      studentId: id, date, subject, status: (index + studentIndex + subjectIndex) % 5 ? "present" : "absent",
      markedBy: section === mainSection ? "demo-cr" : "demo-cr-2", classSection: section,
    }));
  })));
  await AssignmentSubmissionModel.insertMany(students.map(({ id }, index) => ({
    _id: `demo-submission-${index}`, updateId: "demo-assignment", userId: id, status: "submitted", score: 92 - index * 5,
    feedback: "Clear model. Explain the relationship cardinalities in more detail.", submittedAt: new Date(now - dayLength),
  })));
  await PresentationModel.insertMany(students.map(({ id }, index) => ({
    _id: `demo-presentation-grade-${index}`, updateId: "demo-presentation", userId: id,
    scheduledDate: new Date(now - dayLength), status: "completed", score: 90 - index * 4, feedback: "Good pacing and clear examples.", duration: 10,
  })));
  await PerformanceMetricsModel.insertMany(students.map(({ id }, index) => ({
    _id: `demo-performance-${index}`, userId: id, attendancePercentage: 86, assignmentCompletion: 50,
    presentationCompletion: 100, overallScore: 83 - index * 2,
  })));
}

async function run() {
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error("DEMO_PORT must be a valid TCP port.");
  await Promise.all([stat(resolve("dist/index.js")), stat(resolve("../client/dist/index.html"))]);
  const uploads = await mkdtemp(join(tmpdir(), "smartcollege-demo-"));
  let mongo: MongoMemoryServer | undefined;
  try {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri("smartcollege_demo");
    await mongoose.connect(uri);
    await seed(uploads);
    await mongoose.disconnect();

    console.log(`SmartCollege demo at http://localhost:${port} (temporary local database)`);
    const server = spawn(process.execPath, ["dist/index.js"], {
      stdio: "inherit",
      env: { ...process.env, MONGODB_URI: uri, NODE_ENV: "development", HOST: "127.0.0.1", PORT: port, UPLOAD_DIR: uploads },
    });
    const stop = () => server.kill();
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    try {
      await new Promise<void>((done, fail) => {
        server.once("error", fail);
        server.once("exit", (code) => {
          if (code) process.exitCode = code;
          done();
        });
      });
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    }
  } finally {
    await mongoose.disconnect();
    await mongo?.stop();
    const target = resolve(uploads);
    if (dirname(target) === resolve(tmpdir()) && basename(target).startsWith("smartcollege-demo-")) {
      await rm(target, { recursive: true, force: true });
    }
  }
}

void run().catch((error: Error) => {
  console.error("Could not start demo. Build the server and the self-hosted client first.", error.message);
  process.exitCode = 1;
});
