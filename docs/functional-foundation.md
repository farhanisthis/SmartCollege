# Functional foundation

Attendance uses canonical User._id for writes and enrollment for display. The existing historic record identifies a student, date and subject. Repeated periods share one mark and display all scheduled times together. Per-period tracking needs stable occurrence IDs, updated imports and reports, and a migration policy that preserves the ambiguity of historical marks. Local date overrides affect the attendance view in that browser.

Admin writes the academic timetable. The academic reader joins active section subjects and resolves assigned teachers. The representative and student see their own section, and teachers see assigned slots across sections. TTDM remains available as an archived reference. No schedule data was migrated. Existing slots without an active matching subject require reconciliation in admin. The scheduling conflict queue is process-local.

Reuse AttendanceManager, StudentAttendanceTracker, TimetableDisplay, update cards and composer, performance views, admin forms, and authentication in the redesigned workspace. Use role-aware routing, a shared shell and compact navigation for portfolio widths. Check 390×700, 640×400, 800×500 and 960×600 at 100% zoom. Contain wide attendance tables within their region or use existing mobile rows. No visual design approval was assumed.

## Verification

Build the self-hosted client with `npm run build --prefix client -- --mode selfhosted` and the server with `npm run build --prefix server`. Run `npm run demo --prefix server` with `DEMO_PORT=10391` in a fresh process for each test run. With Chrome available and playwright-core installed, run `node server/demo/functional-foundation.cjs`. Point `PLAYWRIGHT_MODULE` at the package path if installed outside the project. Set `SMARTCOLLEGE_RECORDINGS` to a directory to capture role videos. The test changes synthetic fixture state, so start with a fresh fixture database. The fixture uses provider fallback for the text announcement. Live AI processing, uploads and external delivery are outside this verification.

The prior discovery recording `recordings/representative-to-student-api-assisted.webm` documents the rejected form save and subsequent off-screen API intervention. The foundation recordings use the form to persist the marks and use the student UI to verify the result.

Verified with the four local synthetic roles on December 6, 2026. The browser suite passed manual save, visible failure and retry, persisted roster marks after reload, student statistics and history, section and role boundaries, announcement publication and student visibility after refresh, admin slot creation and editing, section/room/teacher conflict rejection, timetable visibility across roles, repeated-period grouping, and the teacher assignment relationship returned by the academic API. Both builds and TypeScript checks passed. Vite reported its existing bundle-size warning.
