# Portfolio demo implementation contract

Use a dedicated synthetic deployment behind a first-party reverse proxy. Forward app assets, APIs, attachment paths and WebSocket upgrades through one origin. Use a Secure HttpOnly cookie, explicit origin validation and CSRF protection on mutations. Set the allowed frame ancestors and offer a first-party standalone route. Omit production credentials, provider keys and storage from the demo runtime.

Bootstrap a random visitor realm from an immutable fixture version. Store realm, generation and actor in the server session. Provide one-click POST role switching for Student, Representative, Teacher and Admin through a fixed fixture actor mapping. Rotate sessions on switch and clear actor-specific caches and sockets while preserving realm data. Resolve current roles server-side on every protected request. Reset seeds a new generation then atomically swaps the session binding, revokes earlier sessions and schedules storage cleanup. Time-limit idle and absolute lifetime, cap realm creation and uploads, and run an orphan sweeper. Recheck realm generation for writes that cross a reset.

| Surface | Isolation requirements |
| --- | --- |
| Auth, profile, preferences, admin, bulk users | Bind identity and all target IDs to trusted realm context. Reject production sessions and enforce role permissions, including on accounts edited mid-session. |
| Updates, dashboard, notifications, performance | Scope feeds, ownership, author lookups, views, assignment submissions, presentations and metrics to the realm. |
| Attendance, subjects, timetable | Scope roster, import, delete, aggregate, academic joins, teacher relationships and conflict checks. Derive section authorization from the actor. |
| Files, previews, uploads, profile pictures | Authorize realm metadata and owner before delivery. Bind object keys and derived files to generation. Route static download bypasses through the same checks. |
| AI, enhancements, OCR diagnostics and health | Disable external providers or substitute synthetic fixtures. Audit fallback, diagnostic and legacy routes. Deny production-service network access. |
| Socket.IO | Authenticate handshake, derive room from trusted realm server-side, revoke socket access on role switch/reset/expiry and eliminate global broadcasts. |
| Browser, proxy and server caches | Key by generation and actor when relevant. Disable shared caching for authenticated responses and clear local storage for retired generations. |
| Mongo, files and jobs | Start with per-realm synthetic databases and scoped storage prefixes. Centralize model selection from trusted realm metadata. Bind imports, cleanup and jobs to realm generation. |

Before public exposure inventory each registered route, static handler, socket event and model query against this table. Test two visitors across four roles, role switches sharing realm data, cross-realm guessed IDs and attachments, socket deliveries, expiry, and reset concurrent with writes. CI should block routes without an explicit isolation classification. The existing fixture runner is for local testing only.
