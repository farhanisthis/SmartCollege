const assert = require("node:assert/strict");
const { mkdir } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright-core");

const base = `http://localhost:${process.env.DEMO_PORT || "10391"}`;
const recordings = process.env.SMARTCOLLEGE_RECORDINGS;
const testTime = new Date("2030-01-07T06:00:00Z");
const button = (page, name) => page.getByRole("button", { name, exact: true });
const tab = (page, name) => page.getByRole("tab", { name, exact: true });

async function run() {
  if (recordings) await mkdir(recordings, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const recordingsByRole = new Map();
  try {
    async function pageFor(username, password) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        timezoneId: "Asia/Kolkata",
        recordVideo: recordings ? { dir: recordings } : undefined,
      });
      await context.route("**/*", (route) => route.request().url().startsWith(base + "/") ? route.continue() : route.abort());
      const page = await context.newPage();
      recordingsByRole.set(context, { username, video: page.video() });
      page.setDefaultTimeout(8000);
      await page.clock.setFixedTime(testTime);
      await page.goto(base + "/login");
      await page.getByLabel("Username", { exact: true }).fill(username);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await button(page, "Sign in").click();
      await page.waitForURL(username === "admin" ? "**/admin" : base + "/");
      return page;
    }

    const rep = await pageFor("representative", "RepDemo2026");
    await rep.goto(base + "/?view=performance");
    const mark = rep.locator('button[title="Mark all present"]').first();
    await mark.click();
    const save = button(rep, "Save Attendance");
    const savePath = "/api/attendance/save-day";
    await rep.route("**" + savePath, (route) => route.fulfill({
      status: 400,
      json: { error: "Synthetic validation failure" },
    }), { times: 1 });
    await save.click();
    await rep.getByRole("alert").filter({ hasText: "Synthetic validation failure" }).waitFor();
    const responsePromise = rep.waitForResponse((response) => response.url().endsWith(savePath));
    await save.click();
    const response = await responsePromise;
    assert.equal(response.status(), 200);
    const { attendance, date } = response.request().postDataJSON();
    assert.equal(attendance["demo-student"].DB301, "present");
    assert.equal(attendance["CS-A-001"], undefined);
    await rep.getByRole("status").filter({ hasText: "Attendance saved" }).waitFor();
    await rep.reload();
    await rep.getByRole("row").filter({ hasText: "Avery Patel" })
      .locator('button[title="Click to mark Avery Patel as absent"]').waitFor();

    const student = await pageFor("student", "StudentDemo2026");
    await student.goto(base + "/?view=performance");
    await student.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Attendance", exact: true }).click();
    const dialog = student.getByRole("main");
    await dialog.getByText("DB301", { exact: true }).first().waitFor();
    const history = await (await student.request.get(base + "/api/attendance/history?limit=50")).json();
    assert.match(JSON.stringify(history), new RegExp(date));
    assert.equal((await student.request.post(base + savePath, { data: { date, attendance } })).status(), 403);
    assert.equal((await rep.request.post(base + savePath, { data: {
      date, attendance: { "demo-student-3": { DB301: "present" } },
    } })).status(), 400);
    assert.equal((await student.request.get(base + "/api/timetable/CS-B")).status(), 403);
    await dialog.getByText(/Classes Attended/i).waitFor();
    const dbStats = dialog.getByRole("heading", { name: "DB301", exact: true });
    await dbStats.locator("../..").getByText(/Present: [1-9]/).waitFor();

    console.log("PASS attendance, retry after validation error, student history and section boundaries");

    await student.goto(base + "/?view=updates");
    await rep.getByRole("link", { name: "Class updates", exact: true }).click();
    const announcement = "Foundation showcase library hours";
    await button(rep, "New update").click();
    await rep.locator("#contextText").fill(`Announcement: ${announcement}. The library opens at nine on Monday.`);
    const publishResult = rep.waitForResponse((response) => response.url().endsWith("/api/updates/unified"));
    await button(rep, "Create Update").click();
    assert.equal((await publishResult).ok(), true);
    await student.reload();
    await student.getByText(new RegExp(announcement, "i")).first().waitFor();
    console.log("PASS representative announcement appears in student feed");

    const admin = await pageFor("admin", "AdminDemo2026");
    await tab(admin, "Timetable").click();
    await admin.getByLabel("Class section").selectOption("CS-A");
    await admin.getByLabel("Subject", { exact: true }).selectOption("DB301");
    await admin.getByLabel("Day", { exact: true }).selectOption("Monday");
    await admin.getByLabel("Start time").fill("14:30");
    await admin.getByLabel("End time").fill("15:30");
    await admin.getByLabel("Room", { exact: true }).fill("Foundation Studio");
    await button(admin, "Schedule class").click();
    const slot = admin.getByRole("listitem").filter({ hasText: "Foundation Studio" });
    await slot.getByRole("button", { name: "Edit", exact: true }).click();
    await admin.getByLabel("Room", { exact: true }).fill("Foundation Studio 2");
    await button(admin, "Save timetable entry").click();
    await admin.getByText(/Monday.*Foundation Studio 2/).waitFor();
    async function expectConflict(section, room, message) {
      await admin.getByLabel("Class section").selectOption(section);
      await admin.getByLabel("Subject", { exact: true }).selectOption("DB301");
      await admin.getByLabel("Start time").fill("14:45");
      await admin.getByLabel("End time").fill("15:00");
      await admin.getByLabel("Room", { exact: true }).fill(room);
      const rejected = admin.waitForResponse((response) =>
        response.url().endsWith("/api/admin/slots") && response.request().method() === "POST");
      await button(admin, "Schedule class").click();
      assert.equal((await rejected).status(), 409);
      await admin.getByRole("alert").filter({ hasText: message }).waitFor();
    }
    await expectConflict("CS-A", "Another studio", "section or room");
    await expectConflict("CS-B", "Foundation Studio 2", "section or room");
    await expectConflict("CS-B", "Another studio", "assigned teacher");

    const teacher = await pageFor("teacher", "TeacherDemo2026");
    for (const page of [rep, student, teacher]) {
      await page.goto(base + "/?view=timetable");
      await page.getByText(/Foundation Studio 2/).waitFor();
    }
    await rep.goto(base + "/?view=performance");
    await rep.getByText(/09:00.*14:30/).first().waitFor();
    await tab(admin, "Subjects").click();
    await admin.getByRole("listitem").filter({ hasText: "CS-A" }).filter({ hasText: "DB301" })
      .getByRole("button", { name: "Edit", exact: true }).click();
    await admin.getByLabel("Assigned teacher").selectOption("demo-teacher-2");
    await button(admin, "Save subject").click();
    await admin.getByRole("listitem").filter({ hasText: "CS-A" }).filter({ hasText: "DB301" })
      .getByText(/Sam Nair/).waitFor();
    const updated = await (await student.request.get(base + "/api/timetable")).json();
    assert.equal(updated.data.find((slot) => slot.room === "Foundation Studio 2").teacherName, "Sam Nair");
    await teacher.reload();
    await teacher.getByText(/Foundation Studio 2/).waitFor({ state: "hidden" });
    console.log("PASS admin teaching assignment updates academic API");
    const studentNav = student.getByRole("navigation", { name: "Workspace" });
    await studentNav.getByRole("link", { name: "Overview" }).click();
    await student.getByRole("heading", { name: /Welcome, Avery/ }).waitFor();
    await student.getByRole("link", { name: /Overall attendance.*%/ }).waitFor();
    await studentNav.getByRole("link", { name: "Attendance", exact: true }).click();
    await student.getByText("Overall Attendance", { exact: true }).waitFor();
    await studentNav.getByRole("link", { name: "Timetable", exact: true }).click();
    await button(student, "Day").click();
    await student.getByLabel("Day of week").selectOption("Sunday");
    await student.getByText("No classes scheduled.").waitFor();
    await button(student, "Week").click();
    await student.getByText(/Foundation Studio 2/).waitFor();
    await student.setViewportSize({ width: 390, height: 844 });
    assert.equal(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    console.log("PASS student overview, dedicated attendance and responsive timetable navigation");
    console.log("PASS admin schedule create and edit, timetable visibility across three roles, grouped periods");
  } finally {
    for (const context of browser.contexts()) {
      const { username, video } = recordingsByRole.get(context) || {};
      await context.close();
      if (video && recordings) {
        const destination = path.join(recordings, `after-${username}.webm`);
        await video.saveAs(destination);
        await video.delete();
        console.log("Recording:", destination);
      }
    }
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
