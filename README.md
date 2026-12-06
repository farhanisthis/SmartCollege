# Smart College

Smart College is a React portal backed by Express and MongoDB. Students can read class updates and review academic records. Class representatives can publish updates and manage class records.

## Run locally

From the repository root, install the two packages.

```powershell
npm ci --prefix server
npm ci --prefix client
```

Create `server/.env` and set `MONGODB_URI` to a development MongoDB database. Sign-in requires an existing student or class representative account in that database. AI-assisted features also require provider credentials.

Run the API and Vite in separate terminals.

```powershell
npm run dev --prefix server
```

```powershell
npm run dev --prefix client
```

Open `http://localhost:5173`. Vite proxies API and Socket.IO traffic to port 10000. Run the checks and builds from the repository root.

```powershell
npm run check --prefix server
npm run check --prefix client
npm run build --prefix server
npm run build --prefix client
```

## Populated local demo

With dependencies installed, run these commands from the repository root.

```powershell
npm run build --prefix client -- --mode selfhosted
npm run build --prefix server
$env:DEMO_PORT = "10001"  # Optional. Defaults to 10000.
npm run demo --prefix server
```

The demo creates an isolated MongoDB database and binds the HTTP server to localhost. It includes two sections, students, representatives, teachers, subjects, teacher assignments, a full weekly timetable, announcements, coursework, an attachment, attendance, grades, and performance records. The first run may download the MongoDB executable. Stopping the demo discards its data.

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `AdminDemo2026` |
| Class representative | `representative` | `RepDemo2026` |
| Teacher | `teacher` | `TeacherDemo2026` |
| Student | `student` | `StudentDemo2026` |

Sign in as the administrator and add a section, create accounts under **People**, assign a teacher under **Subjects**, then schedule classes under **Timetable**. Admins can also register a section inferred from existing records to bring it into the catalog. Section and subject codes remain stable to preserve timetable and attendance links. Teachers see their assigned classes across sections. Students and representatives see their own section's timetable.

For a provider-free attendance import, sign in as the representative and paste the following into the attendance uploader. Select the intended date. Use real enrollment numbers and subject codes from the section when importing into your own database.

```text
Enrollment,DB301,WEBL
CS-A-001,P,A
CS-A-002,P,P
```

## Create the first administrator

Against the intended MongoDB database, set `SMARTCOLLEGE_ADMIN_USERNAME` and `SMARTCOLLEGE_ADMIN_PASSWORD` (at least 12 characters) in the command environment. Optionally set `SMARTCOLLEGE_ADMIN_NAME`. Run `npm run admin:create --prefix server` and clear the password from the command environment afterward. Existing usernames are rejected. Demo credentials apply only to the isolated demo database.

## Deployment

For separate frontend and API hosts, set `VITE_API_URL` to the public API URL at build time. On the API host, set `NODE_ENV=production`, `SESSION_SECRET` to a strong random secret, and `CORS_ORIGIN` to the exact browser-facing frontend origin. Separate multiple origins with commas. Use HTTPS. Browsers that block third-party cookies can prevent cross-site sign-in.

For a single host, build the frontend with `npm run build --prefix client -- --mode selfhosted` and leave `VITE_API_URL` unset. Build the server and run it with `npm start --prefix server`. Express serves the sibling `client/dist` directory when present. Use the same production environment settings for MongoDB and the session secret.

Login sessions are stored in the configured MongoDB database in `smartcollege_sessions`. Keep `SESSION_SECRET` stable across deployments. The database account needs read/write and index creation access on that collection.

## Audit and revamp

| Area | First-pass changes | Remaining work |
| --- | --- | --- |
| Sign-in and navigation | Responsive sign-in, password visibility, password-manager support, and linkable workspace views | Test the highest-traffic student and representative workflows with real users |
| Class updates | Search, shared mobile and desktop filters, pagination, and distinct error, loading, and empty states | Move from offset pagination to cursors and batch the per-update view-status reads |
| Sessions and data access | Origin checks, persistent MongoDB sessions, regenerated login sessions, authenticated live connections and uploads, and removal of the public assignment debug endpoint | Add request throttling. Migrate legacy plaintext passwords, replace shared initial passwords, and add account recovery |
| Class boundaries | Timetables, attendance imports, and representative rosters use section-specific records | Extend section ownership to the class feed, attachments, and remaining representative actions |
| Repository hygiene | Type checks no longer generate JavaScript alongside TypeScript | Review tracked student exports and logs, rotate any exposed credentials, and remove committed generated server JavaScript |
| Dependencies | Applied compatible updates reported by npm audit | Plan upgrades for Drizzle and Zod and replace or upgrade the spreadsheet library |
| Operations | Documented the separate-host and single-host configurations | Move uploads to durable object storage and add automated regression coverage for attendance, grades, and upload processing |
