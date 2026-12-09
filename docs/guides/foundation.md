# Foundation Completion · Engineering Guide

| | |
|---|---|
| Owner | TB |
| Milestone | M0 |
| Backend modules | `organisation`, `access`, `audit`, `settings`, `workflow`, `documents`, `imports` |
| Frontend paths | `app/src/features/people/`, `app/src/features/settings/`, `app/src/shell/Search.tsx` |
| Permission key(s) | `people`, `settings`, `ess` (own records) |
| Capabilities | none of its own; `access` holds the convention and the catalogue, and Settings · Roles & Permissions gives every module's (§6.3) |
| Screens (PROGRESS.md rows) | #24, #14, #91, #92, #69, #71, #72, #76, #78, #79, and the M0 items |
| Status | Agreed |
| Last changed | 07/12/2026 |

Sources: MILESTONES §5 (M0 scope and definition of done); BACKEND_STRUCTURE §4 (workflow), §5
(documents), §9 (import engine and the staff importer), §11, §13 (M0 definition of done), §16
(pagination), §17 (create-admin); `docs/guides/identity.md` (sign-in, Users, security); and
`docs/guides/organogram.md` (Organogram and Org Chart, which this guide schedules but does not
restate). Twenty decisions taken by TB on 16/10/2026 are in §6; they are binding for this work.

GE owns the "Nine M0 modules" row; TB claimed the modules below on 16/10/2026 and told GE. Every PR
from this guide names GE as reviewer.

---

## 1 · What it is for

M0 is not finished. Sign-in, sessions, two-step, passkeys, the PIN, Users and the bell are built
(`identity`, `security`, `users`, `notifications`). What is left is everything else the foundation
promises: the people data and its import, the settings every module reads, roles and permissions
that can be changed on screen, the audit log, the approvals engine's routes, documents through the
vault, and search that reaches every screen and record. When this guide is built, MyCity's real
staff are in the system on staging and production with their roles and logins (not yet invited),
and every foundation screen runs on the real API.

### 1.1 Four tracks

The work is split into four tracks, each one PR, each run from its own prompt in a new chat. Each
track owns the files listed; a track that needs another's file asks in its PR rather than editing it.

| Track | Builds | Owns | Migration block | Seed file |
|---|---|---|---|---|
| **A · People** | `organisation` (departments, employees, reporting lines, seats, employee 360), the staff importer `employee.import.js`, People · Employees (#24) full register, Org Chart (#91) and Organogram (#92) to `organogram.md`, the real staff roster load on staging and production, the staging demonstration seed | `src/modules/organisation/`, `seeds/staff/`, `seeds/staging/`, `scripts/db/seed.js`, the deploy step that loads the roster, `app/src/features/people/`, `app/src/features/organogram/` | `0300` to `0349` | `seeds/reference/0349_*` |
| **B · Imports and documents** | `imports` (the generic API over any registered importer, the Import wizard and Imports history as Settings · Imports, opened with `?importer=<key>`), `documents` (gated upload, download, versions), ESS · My Documents (#14), the Documents tab on an employee's record | `src/modules/imports/`, `src/modules/documents/`, `app/src/features/imports/`, the My Documents tab, the employee record's Documents tab (added after A merges) | `0350` to `0399` | `seeds/reference/0399_*` |
| **C · Access, settings, audit** | `access` (roles and grants editing, field visibility, capabilities), `settings` (organisation profile, working week, holidays, numbering, editable security rules), `audit` (read, filter, export) and their Settings screens: Organisation (#69), Roles & Permissions (#71), Documents & Numbering (#76), Security (#78), Audit Log (#79) | `src/modules/access/`, `src/modules/settings/`, `src/modules/audit/`, `app/src/features/settings/` (except Users and Approvals) | `0400` to `0449` | `seeds/reference/0449_*` |
| **D · Workflow and search** | `workflow` routes (my approvals, decide, withdraw), Settings · Approvals (#72) designer, the leave approval definition; ⌘K search over screens, actions, people, logins and departments; the search coverage gate | `src/modules/workflow/`, `src/shared/search/` route and providers, `app/src/shell/Search.tsx`, the Approvals screen, `scripts/check/search-coverage.js` | `0450` to `0499` | `seeds/reference/0499_*` |

**Running them in parallel.** A, B and C can run at the same time. D can run at the same time too,
but merges last: its gate checks every screen and record type the other three add. A owns the
staff importer and registers it with the import engine; B's wizard and history work with any
registered importer, so the two meet only at the engine (`shared/import`), which exists. People ·
Employees' Import Staff opens B's wizard at Settings · Imports with `?importer=employees`. Shared files (`docs/PROGRESS.md`, `README.MD`,
`packages/contract/contract.gen.ts`, `src/shared/route-map.js`) conflict on merge: merge `main` in,
keep both sides of PROGRESS and README, regenerate `contract.gen.ts` with `npm run gen:contract`,
never hand-merge it.

### 1.2 Not code: what people do

These finish M0 and no prompt can do them:

- TB: the `staging` environment's `STAGING_SSH_KEY` secret (the whole private file, `-----BEGIN` to
  `-----END`) and `PROD_SSH_KEY` (`docs/runbooks/deploy.md` §1); every release since PR 29 stopped
  there.
- TB or GE: the SMTP password and `MAIL_SEND_PER_HOUR` (staging 10, production 40) in both server
  `.env` files; DKIM, SPF and DMARC Valid in cPanel (`docs/runbooks/dns-and-mail.md`).
- TB: `create-admin --build-account --env=staging`, then the same on production after GE approves the
  production step (`docs/runbooks/first-accounts.md`).
- GE: the offsite backup host and the WhatsApp alert links (`docs/runbooks/backup-restore.md`,
  `monitoring.md`); GitHub branch protection (`github-settings.md`).

## 2 · Screens affected

| Screen | Where | Who | Track | Today | After |
|---|---|---|---|---|---|
| People · Employees (#24) | Staff app | `people` view; add, edit, archive with create, edit, delete | A | **Built** (17/10/2026) | Real API: list at 25 with search, filters and server sort, the record with tabs, Add, Edit, Archive, Restore, Send Invite, Import Staff |
| Employee record (360) | People · Employees, opened from a row | `people` view, field masks apply | A | **Built** (17/10/2026) | Profile, job, reporting line, login, documents and history on the real API; the Documents tab (`EmployeeDocuments.tsx`, 12/11/2026, AJ for M5) is on track B's `documents` routes: the counts, the list with a document beside it (`ListDetail`; a sheet on a phone), View File and Download, Verify Document, Request Document and Upload Document (`people` edit) |
| Org Chart (#91), Organogram (#92) | ESS and People | Everyone (Org Chart); `people` edit (Organogram) | A | **Built** (17/10/2026) | As `organogram.md` describes, on the real API, with the phone focus view |
| Settings · Imports (#93, new screen) | Settings; Import Staff on People · Employees opens it | The importer's permission (`people` create for staff); history `settings` view | B | **Built** (17/10/2026) | Upload, map, preview with errors, commit, revert; every batch with its counts, error file and Revert |
| ESS · My Documents (#14) | ESS | The person (own) | B | **Built** (17/10/2026) | Their documents and the ones People asked for, upload, download, preview |
| Settings · Organisation (#69) | Settings | `settings` view, edit; holidays `settings` create, delete | C | **Built** (17/10/2026; brand files 19/10/2026, §6.11) | Organisation profile, the brand files (Logo, White Logo, Icon), working week, public holidays (Nigeria's seeded, the moon-dated and weekend ones Expected until confirmed; others entered on screen) |
| Settings · Roles & Permissions (#71) | Settings | `settings` view; edit, create, delete to change | C | **Built** (17/10/2026; redesigned 18/10/2026, §6.10) | Roles beside the role in view (desktop) or by level (phone), each module's access as one level with Approve and Export, review before save, who holds a role; the grants matrix as a second view; field visibility and capabilities per role |
| Settings · Documents & Numbering (#76) | Settings | `settings` view, edit | C | **Built** (17/10/2026) | Every numbering scheme with its next number, editable. No other document setting is specified yet |
| Settings · Security (#78) | Settings | `settings` view, edit | C | **Built** (17/10/2026) | Session length, idle lock, password minimum, two-step by role, failed sign-ins, everyone's sessions with End Session |
| Settings · Audit Log (#79) | Settings | `settings` view with scope all (export: `settings` export), the CEO | C | **Built** (17/10/2026) | The log at 25 with filters, the summary, Excel export downloaded where it was asked for (§6.12), values masked per reader |
| Settings · Approvals (#72) | Settings | `settings` view; edit to change | D | **Built** (17/10/2026) | Every flow, its stages and version; Edit Stages saves a new version |
| ⌘K Search | Everywhere | Everyone, by permission | D | **Built** (17/10/2026) | Screens with synonyms, actions, and every module's records (employees, logins, departments, roles, numbering, holidays, approval flows, imports), 25 a group |
| Settings · Integrations (#77) | Settings | `integrations` view, edit, delete (Implementation Team, System Administrator) | none | **Built** (20/10/2026) | Its own guide: `docs/guides/integrations.md` |
| Settings · Appearance (#75) | Settings | `settings` view; edit to change | none | **Built** (21/10/2026, brought forward from M9 by TB) | The hub's dark palette from four colours, a live preview, contrast, two fonts, the theme and density everyone starts on (§6.15) |
| Settings · Notifications (#74) | Settings | | none | Built with the notification engine | `docs/guides/notifications.md` |
| Settings · Attendance Policy (#73) | Settings | Retired | LA | **Dropped** (TB, 20/10/2026) | The Attendance policy is a rules policy on Knowledge Hub · Policies: `docs/guides/policies.md`, its rules `docs/guides/attendance.md` §6.15 |

## 3 · How the screens relate

1. **The roster.** Each deploy loads `seeds/staff/` through the staff importer (track A runs it
   and owns the importer): new people become employees with a staff number, department, line
   manager (or a vacant seat), and a login in the invited state with their roles. Nobody is emailed.
   People · Employees then lists them, and Settings · Users shows them as Invited.
2. **Inviting.** Operations & People press Send Invite on an employee or a login, one
   person or all at once; `identity` sends the invitation.
3. **Import Staff.** Later staff, or a corrected sheet, go through the Import wizard on Employees.
   Every batch appears in Imports history, where its error file can be downloaded and the batch
   reverted.
4. **Roles and permissions.** A change on Roles & Permissions clears the grants cache, so the next
   request and `/auth/me` see it; the rail and More follow `/me`.
5. **Settings read by modules.** The working week and holidays feed attendance and leave; numbering
   schemes feed every numbered record; security rules feed sign-in and sessions.
6. **Approvals.** Settings · Approvals edits a flow as a new version; Leave (M1) opens a request on
   the leave flow; approvers see it in their approvals and act; Home shows a Waiting on You count
   when Home's API lands.
7. **Audit.** Every write in every module lands in the Audit Log through `emit()`.
8. **Search.** ⌘K reads every provider: screens and actions from the route map and the screen
   catalogue, records from each module's `.search.js`.

## 4 · Data

Every table below exists; the tracks add columns or rows only where the code needs them, in their
own migration block (§1.1), to every rule in `docs/MIGRATIONS.md`.

| Table | Migration | Track | Notes |
|---|---|---|---|
| `department`, `employee`, `org_seat`, `reporting_line` | 0040, 0110, 0210 | A | Employees carry every column of 0110 and 0210; vacant seats are `org_seat` rows, filled by a hire through `organisation.fillSeat` |
| `app_user`, `user_role` | 0010, 0020, 0200 | A | Roster logins: `password_hash = '!invited'`, roles from `seeds/staff/roles.json` |
| `import_batch`, `import_row`, `import_mapping_profile` | 0085 | B | BACKEND_STRUCTURE §9.3 |
| `document`, document versions | 0080 | B | Through the vault and upload engine only. `0350` adds `verified_at` and `verified_by`: People accepting a file is a person's judgement, not the virus scan (§6.9) |
| `document_request` | 0350 | B | What People asked an employee for; a Missing row until it is given (§6.9) |
| `role`, `permission`, `field_visibility`, `capability`, `user_capability` | 0020, 0290 | C | Defaults for field visibility and capabilities in `0449` (§6.3). `0400` adds `role.two_step_required` (§6.4) |
| `role_capability` | 0400 | C | A capability given to everyone holding a role; `user_capability` still gives one to a single person, and a person has the union |
| `setting` rows, working week, holidays, numbering schemes | 0050, 0055, 0099 | C | The organisation profile is `organisation.<field>` rows, the three brand files among them as `organisation.logo_document_id`, `organisation.logo_white_document_id` and `organisation.icon_document_id` (§6.11), read by everything that prints the company through one reader, `shared/organisation/profile.js` (until 19/10/2026 documents and system mail read a single `organisation.profile` row that nothing wrote, so they always printed the defaults); security rules are `security.<rule>` rows with an `.env` floor (§6.4). Nigeria's public holidays for 2026 and 2027 are seeded by `0448`; `0410` adds `public_holiday.expected` for the Eids and the weekday given for a weekend holiday, until someone confirms them (TB, 17/10/2026). The Report Run scheme (`report_run`, RPT-0001, never reset) is seeded by `1199` (TB, 17/10/2026); the Work Location Request scheme (`location_request`, WLR-0001, never reset) by `1392` and the Field Assignment scheme (`field_assignment`, FA-0001, never reset) by `1393` (LA, 19/10/2026); the Organisational Goal scheme (`organisational_goal`, ORG-2026-01, each plan year) by `2291` (JBS Praxis, 27/10/2026; `performance.md` §6.1); the Application scheme (`application`, APP-0001, never reset, the reference a candidate is given) by `4199` (GE, 04/11/2026; `recruitment.md` §6.2) |
| `audit_ledger`, `event_log` | 0030 | C | Read only. `0400` adds the indexes the Audit Log filters on (when, module, action, record) and one on live sessions |
| `spent_challenge` | 0230 | C | `0400` widens its purpose check with `two_step_setup`, the ticket of the set-up step at sign-in (§6.4) |
| `workflow_definition`, `workflow_instance`, `workflow_decision` | 0070 | D | The leave definition in `0499` |

The staff roster is not a reference seed. A26 still holds: `seeds/reference/` carries no people.
The roster lives in `seeds/staff/` and loads through the import engine (§6.1).

## 5 · API

The screens already call these paths on the in-browser mock (`app/src/api/mock/modules/`). Build the
backend to them, or change the screen and the mock in the same PR; never leave the two apart.
Every list pages at 25 through `shared/http/paged.js`. Every route has a contract in
`packages/contract/schemas/<module>.js` with `TABLES`.

**Track A · `organisation`**

| Route | Permission |
|---|---|
| `GET /employees` (search, department, status, work pattern, employment type; sort; `exclude_self=true` leaves the caller out, for a form that may not name them, Raise a Query) | `people` view |
| `GET /employees/summary` | `people` view |
| `GET /employees/minimum-wage` (the Minimum Wage in force today, or nulls; for the Gross Monthly warning, §6.16) | `people` view |
| `GET /employees/:id` (the 360: profile, job, reporting line, login, documents, history; masked per viewer) | `people` view |
| `POST /employees`, `PATCH /employees/:id`, `POST /employees/:id/archive`, `POST /employees/:id/restore` | `people` create, edit, delete |
| `PATCH /employees/:id/line-manager` (a person or a vacant seat; dotted line) | `people` edit |
| `GET /departments`, `POST /departments`, `PATCH /departments/:id` | `people` view, create, edit |
| `GET /org-chart` (the whole tree, §6.6) | `ess` view |
| Organogram routes as `organogram.md` §5 | `people` edit |

`organisation.service.counts(client, scope, { today })` gives headcount, attrition over 90 days and
confirmations due in the next 30, counted as `GET /employees/summary` counts them and from the Lagos
date it is given (`lagos.today()` when none is), never the database's `current_date`. Home's cards read
them through it, so the two screens share one definition.

`organisation.service.importRow(client, values, ctx)` is the one write the staff importer calls:
create or update by `staff_number` or `work_email`, returning `{ action: "create" | "update" | "none",
target_id, before }`. Track A builds both; the roster loader runs the same importer.

**Track B · `imports` and `documents`** (built 17/10/2026)

| Route | Permission |
|---|---|
| `GET /imports/importers`, `/importers/:key/template` | the importer's own (`people` create for staff), checked in the service |
| `POST /imports`, `PUT /imports/:id/mapping`, `PUT /imports/:id/values`, `PUT /imports/:id/choices`, `POST /imports/:id/preview`, `/commit`, `/revert` | the same |
| `GET /imports/:id/values` (Map Values) | the importer's own |
| `GET /imports/:id`, `/imports/:id/rows`, `/imports/:id/report` | the importer's own, or `settings` view |
| `GET /imports` (history) | `settings` view |
| `POST /documents` (a file before the record that will hold it) | a session; it belongs to the uploader |
| `GET /documents/:id`, `/content`, `/variant/:kind`, `/versions` | `vault.canRead` per document; a document the caller may not read is a 404 |
| `POST /documents/:id/versions` | the same, and the document must not be locked |
| `POST /documents/:id/verify` | `people` edit |
| `GET /employees/:id/documents`, `/documents/summary` | `people` view, within scope |
| `POST /employees/:id/documents`, `/employees/:id/document-requests` | `people` edit |
| `GET /ess/documents`, `/ess/documents/summary`, `POST /ess/documents` | the caller's own record |

Beyond BACKEND_STRUCTURE §9.3's list, the wizard also reads `GET /imports/:id`, so a batch survives a
reload; the two `/summary` routes carry the counts above a Vault list, which a page of 25 cannot; and
`POST /documents` is the upload field's own endpoint, for a voice note or a photograph that has no
record yet. The import routes are `self` at the edge because the permission is the importer's and the
importer arrives in the request: `engine.assertMay()` makes the real check and refuses with a 403.
**Map Values** (M7 PR 4, 07/11/2026, LA; `docs/guides/partnerships.md` §6.13): a step every importer
may use, between Map and Preview. A field declares `mapValues` (`shared/import/registry.js`): `list`
(an enum's options, or the importer's `choices()` for a reference), `person` (a reference to an
employee, picked with the people picker) or `place` (a text field the importer reads itself, a city
picked from the address search, F27), with `split()` for a cell holding several values and `skip()`
for one not listed ("National"). `GET /imports/:id/values` lists, for each such column the mapping
feeds, every distinct value of the file once (compared as the engine compares, so "Mr. John" and
"Mr.John" are one), with its row count, what was chosen and what the importer matches unchosen
(`resolve()`, the enum option, or `suggest()`). `PUT /imports/:id/values` keeps the choices on
`import_batch.mapping.values` (no migration: the mapping is jsonb), checked against the field's
choices, a working employee, or a place token our search signed; `create` only where the field may
create (it is then ticked, as on Commit); `save_profile` keeps them with the columns, so the next file
of the same header maps its values too. The run applies them: an enum value reads as its option, a
reference takes the id chosen (or is left empty), a text field asks `ctx.valueOf(field, value)`. Two
small additions came with it: a reference may say `missing: "leave"` (an unmatched value leaves the
field empty, as a note on the row, not an error: a lead owner nobody holds), and `write()` may answer
`notes` the row shows as warnings. An importer without Map Values fields has no such step; the wizard
shows it only when its importer declares one.

**Choices on a row** (09/12/2026, JBS Praxis; `docs/guides/expenses.md` §6.9 rule 7): a row the
importer cannot write without the person's word (an amount that differs from the hub's record, a
likely duplicate) is refused with a problem carrying `choice: true` and the importer's two labels
(`choice_labels`, the expenses importer's Keep File and Keep Hub). `PUT /imports/:id/choices`
(`ImportChoices`: `{ choices: { "<row number>": "file" | "system" } }`) keeps them on
`import_batch.options.choices` (no migration: options is jsonb), only for rows of the file, and puts
a previewed batch back to `mapped`, so it is previewed again before it commits. The run hands the
importer `ctx.choiceOf(row_number)`: `file`, `system` or null. An importer that never asks is
unchanged. Two smaller additions came with it: `write()` may answer `diff` (`{ field: [before,
after] }`), which the row shows as its change on the preview, and an importer with `extract` may
say `readsHidden: true` to read the workbook's hidden sheets as well (`readSheets({ hidden })` in
`shared/spreadsheet/parse.js`; MyCity's expenditure sheet hides its 2025 tab).

The `documents` module mounts at the API root, because an employee's documents are read where the
employee is (`/employees/:id/documents`) while `src/modules/organisation/` is track A's.

A file as a screen draws it before opening it is a `MediaRef` (`packages/contract/schemas/documents.js`,
19/10/2026, TB): the `DocumentRef` with the file's width and height, a PDF's page count
(`document.page_count`, migration `1147`), a video's length and the sizes already made (`variants`,
read from `/documents/:id/variant/:kind`). Besides a photo's sizes and a video's poster, the worker now
counts a PDF's pages and draws its first page as `webp-960` and `webp-320` (`media-derive`, through
`services/media/pdf-pipeline`), so a chat bubble shows the page without opening the file. Opening a
photo, a video or a PDF anywhere in the app is the shared file viewer (`MediaViewer`); a PDF's pages
are drawn in the app by PDF.js (FRONTEND_FOUNDATION §5, PR 3 question 4).

**Track C · `access`, `settings`, `audit`** (built 17/10/2026)

| Route | Permission |
|---|---|
| `GET /settings/organisation`, `PATCH /settings/organisation` | `settings` view, edit |
| `POST /settings/organisation/brand/:slot` (multipart `file`, purpose `brand`; `slot` is `logo`, `logo_white` or `icon`) → `DocumentRef`; `DELETE /settings/organisation/brand/:slot` → `Organisation` | `settings` edit |
| `GET /settings/working-week`, `PUT /settings/working-week` (all seven days at once) | `settings` view, edit |
| `GET /settings/holidays` (year; sort), `POST /settings/holidays`, `PATCH /settings/holidays/:id`, `DELETE /settings/holidays/:id` | `settings` view, create, edit, delete |
| `GET /settings/roles` (search; sort), `/roles/catalogue`, `/roles/matrix`, `/roles/:id` | `settings` view |
| `POST /settings/roles`, `PUT /settings/roles/:id`, `DELETE /settings/roles/:id` | `settings` create, edit, delete |
| `GET /settings/numbering` (search; sort), `/numbering/summary`, `PUT /settings/numbering/:doc_type` | `settings` view, edit |
| `GET /settings/appearance`, `PATCH /settings/appearance` (any of `dark`, `fonts`, `theme_default`, `density_default`; `dark: null` is MyCity's own), `POST /settings/appearance/restore` (the palette the last change replaced) | `settings` view, edit; a change needs a fresh sign-in (403 `REAUTH_REQUIRED`), §6.15 |
| `GET /settings/security`, `PATCH /settings/security` | `settings` view, edit |
| `GET /settings/security/failed-logins` (days; sort), `/security/sessions` (search; sort), `POST /settings/security/sessions/:id/end` | `settings` view, edit |
| `GET /audit` (module, action, actor, record, dates; search; sort), `/audit/summary` | `settings` view with scope all, or the CEO |
| `POST /audit/exports` (the same filters; 202 with the workbook's file pending, downloaded where it was asked for, §6.12) | `settings` export with scope all, or the CEO |
| `GET /exports/:id` (an export's file while its screen waits: pending, done or failed, §6.12) | the person who asked, nobody else (`self`); or a generated document kept for good that the caller may read (a training certificate, `knowledge.md` §6.9) |
| `POST /auth/two-step/setup`, `POST /auth/two-step/enrol` (anonymous, the set-up ticket) | none; `identity.md` §5 |

`PUT /settings/roles/:id` replaces a role's grants, visible fields and capabilities together, so the
matrix, the masks and the capabilities cannot disagree half way through a save. The role picker on
Users keeps `GET /access/roles`.

**Track D · `workflow` and search** (built 17/10/2026)

| Route | Permission |
|---|---|
| `GET /workflow/mine` (waiting on me; `module_key` filter), `/workflow/mine/count` (`waiting`, `overdue`) | the caller's own: the requests whose current stage names them, in modules where they hold `approve`, never one about a record whose screen has not shipped (`shared/delivery-plan.js` `closedTypes`) |
| `GET /workflow/instances/:id` (the route, the decisions, `can_decide`, `can_withdraw`, `can_reassign`) | whoever opened it, the employee it is about, the people its stage names, anyone who decided on it, or `view` on its module within scope; anyone else a 404 |
| `POST /workflow/instances/:id/approve` (optional note), `/reject`, `/request-changes` (a reason, required) | named on the current stage, and `approve` on the request's module (§8) |
| `POST /workflow/instances/:id/withdraw` | the requester, or the CEO |
| `POST /workflow/instances/:id/reassign` (one login and a reason) | `approve` with scope `all` on the request's module (§11) |
| `GET /settings/approvals` (the active version of each flow, 25 a page), `/approvals/summary` | `settings` view |
| `POST /settings/approvals` (a name, a module, its values and its stages; saves version 1, 201; a name whose key exists is refused) | `settings` create |
| `PUT /settings/approvals/:id/steps` (`:id` is the version on screen; saves the next version) | `settings` edit |
| `GET /search` (`q`, `page`, `type` to page one group) | everyone signed in; each group by the reader's own grants |

The `workflow` module mounts at the API root, because its halves live under `/workflow` and
`/settings/approvals`. `GET /search` lives in a module of its own, `search`, because routes are found
only under `src/modules/`; the work is `shared/search`.

**Maps, `maps`** (built 19/10/2026, §6.13; every address picked, never typed, since 20/10/2026:
`docs/guides/addresses.md` §5 is the full table)

| Route | Permission |
|---|---|
| `GET /maps/search` (`q`, 2 to 200 characters, `level` → `PlaceMatches`: at most six `Place`s, each `place_id`, `formatted`, `lat`, `lon`, `kind` and a signed `token`) | everyone signed in (`self`); it reads no record and writes nothing |
| `GET /maps/pin` (`PinQuery`: `lat`, `lon` as degrees, `level` → `Place`: the nearest named address, signed, with the tapped point kept) | everyone signed in (`self`): a point a person pins as an address (addresses.md §6.7) |
| `GET /maps/tiles/:z/:x/:y.png` (`TileParams`: zoom 0 to 20, a column and row that exist at it → the PNG, `no_content` in the contract, `Cache-Control: private, max-age=604800`) | everyone signed in (`self`) |

503 `MAPS_OFF` when no Geoapify key is set (Settings · Integrations, else `GEOAPIFY_API_KEY`), 429 `MAPS_BUSY` over the provider's
quota or, on the Free plan, once today's daily limit set there is reached, 502 `MAPS_UNAVAILABLE` when the provider refuses, sends a tile that is not an image, or takes
longer than 4.5 seconds.

## 6 · Rules and calculations

### 6.1 The staff roster (TB, 16/10/2026)

- The repository is private (TB, 16/10/2026), so the roster is committed: track A adds
  `seeds/staff/staff-list.xlsx` (MyCity's staff sheet as TB gives it in that chat) and
  `seeds/staff/roles.json` (each person's roles, the CEO flag, and the work email of the Operations
  & People Lead, which the sheet lacks; TB gives it in that chat; since 24/11/2026 Obianuju Nwoye's,
  `obianuju@mycityapp.io`, below). The sheet holds 18 people and 2 vacant seats (Head
  Sales & Revenue, Technical Assistant), with Staff ID, name, designation, team, gender, joining
  date, date of birth, line manager, email, phone, employment type, work arrangement, work hours and
  bank name.
- **It loads by itself on staging and production.** No person runs a command. Each deploy, after
  migrations, the loader runs the staff importer over the sheet (track A: the importer, the loader
  and the deploy step) as the system actor, then applies `roles.json`. It is idempotent: a person
  already present (matched by staff number, then work email) is left as the app has them, so an edit
  made on screen is never overwritten; a new row in the sheet is added. A row that fails is reported
  in the deploy log and the batch in Imports history, and does not stop the deploy.
- **This overrules "production is never seeded" for the real staff only** (TB, 16/10/2026).
  Demonstration data still never reaches production. CLAUDE.md says so.
- Each person the roster brought gets a complete employee record, a login in the invited state and
  their roles. **No email is sent**: Send Invite (one or all) does that, later. Somebody People add
  on screen is theirs to invite or not: the roster never gives them a login (25/10/2026).
- Roles (`roles.json`): the CEO flag and Management for the CEO; Management for the Program Manager
  and the CTO, who is also System Administrator; Operations & People for the Operations & People
  Lead; Head of Department for the Head of PR, Marketing and Brand Strategy; Line Manager for the
  Back-end Manager; Staff for everyone else. A post is matched by its exact title, case and
  punctuation aside, never by the words it shares with one: "Deputy Chief Technology Officer" is
  Staff, not System Administrator (25/10/2026).
- **A post the sheet does not hold** can be given its line manager in `roles.json`, in the same
  words as the sheet's Line Manager column: the Implementation Partner (the build account, which
  `create-admin` makes before any roster, in its own Implementation department with the short code
  IMP, which retires with the account at handover: `docs/runbooks/first-accounts.md` §5; QA BG-042,
  25/11/2026) reports to the CTO (TB, 19/10/2026). The loader gives that
  line on every run, only while the person has none, so a manager set on screen stays.
- Line managers come from the sheet's Line Manager column: a name, a title ("<first name> - Head PR &
  Marketing", "Program Manager", "CEO"), or a vacant post with a dotted line ("Head Sales & Revenue,
  with dotted line to Head PR & Marketing": the vacant seat as line manager, the Head of PR as the
  dotted manager). The mapping from those texts to people and seats is written once, tested, and
  shown in the import preview. A VACANT row's Line Manager is the seat's own line: the importer
  gives it to the seat (the roster only while the seat has none), so the sheet places an open post
  as it places a person. MyCity's sheet names both (TB, 19/10/2026): Head Sales & Revenue under the
  Program Manager, Technical Assistant under the CEO.
- **MyCity's names are kept true on every deploy** (TB, 22/10/2026; `docs/guides/performance.md`
  §6.20). The loader keeps what the app already has, so a new name in the sheet would never reach a
  department or person already loaded. `seeds/staff/nomenclature.json`, applied by
  `scripts/db/staff-nomenclature.js` through the organisation service before the sheet is imported and
  again after it, renames a department from a former name in place (same id, nobody moved out), creates
  one the sheet names and the database lacks with its code, gives each department MyCity's short code
  (GM, TBO, BM, PG, PC) where the system made one from the name, retires a department merged into
  another once empty (Technology into Technology & Back-office Ops), gives posts and open seats the
  chart's titles, moves the Partnership & Growth posts out of Branding & Marketing, moves David's line to
  Chinyere, and fills an empty department head. Each step changes only what still holds the old value;
  the deploy log lists what it changed. The changes to people and seats (merges, titles, seats, moves,
  lines) are applied **once per version of `nomenclature.json`** (the event `department.names_applied`
  carries its checksum), so a title, a department or a line People change on screen afterwards stays,
  even one that matches an old name. The departments, their codes and heads are given only to a
  database that has never had MyCity's names, its first deploy (JBS Praxis, 27/10/2026): after that
  they are People's, kept on People · Departments (`docs/guides/organogram.md` §6.1), and no deploy
  renames a department, makes one again, changes a code or sets a head, even with a new version of
  `nomenclature.json`. A department is found by its name or MyCity's code, so one renamed on screen
  is still the same one for the moves. The sheet and `roles.json` carry the same names, so
  a fresh database ends the same way. Each deploy then gives every department head their role
  (organogram.md §6.1: Head of Department while they head, unless a role of theirs already sets a
  function's goals).
- **The sheet was corrected on 19/10/2026 (TB).** Aaron Agama's team is Sales & Marketing (the
  sheet said Marketing, a department of one); Markerting is Marketing in three titles; Operations&
  People Lead is Operations & People Lead, and its `roles.json` key with it; two work emails had a
  mistyped domain (gheil.com and gpril.com, for gmail.com). A person already loaded is never written
  over, so staging takes these on screen (`docs/runbooks/staff-roster.md` §6).
- **A post that changes hands changes its row** (JBS Praxis, 24/11/2026; QA BG-004). Cynthia Osasere
  Osakunih has left MyCity, and Obianuju Nwoye is the Operations & People Lead from 01/11/2026: her
  row (Staff ID 00038, People & Culture, FTE, Remote, under the Program Manager, Gender left empty as
  not recorded) takes the place of Cynthia's (S/N 6, 00018), and `roles.json` gives the post
  `obianuju@mycityapp.io`. On staging, where People added her on screen as 00038, the loader finds
  her by that number and the post's email and leaves her exactly as entered; Cynthia, no longer on
  the sheet, stays as People left her (archived), never restored, renumbered or removed. A fresh
  database (production's first deploy) creates Obianuju with an invited login, Operations & People,
  and as head of People & Culture (`nomenclature.json` names the post as its head).
- FTE is `full_time`; Remote and Hybrid are `remote` and `hybrid`. The working hours column (Monday
  to Friday 09:00 to 17:00, Saturday 09:00 to 15:00) is the organisation's working week (A22), set by
  track C, not per person.
- A person with no staff ID gets one from `numbering.allocate()`. The counter is moved past every
  number the sheet claims **before any row is written**, so a row with no Staff ID is never given a
  number a later row claims, and a holder moved off a number lands above them all, once; it is moved
  again after the load, so the next person added on screen cannot be given one that is taken. A
  Staff ID a spreadsheet read as a number (19) gets its leading zeros back (00019).
- **A column the whole sheet gets wrong is not imported**, and the deploy log says why. MyCity's own
  sheet holds a day and month with no year under DOB, and the same placeholder under Phone, in every
  row: mapping either would fail every row instead of loading the person. A column with one good
  cell among bad ones is imported, and its bad cells are row problems as usual. Work Hours and S/N
  are not fields of a person at all (the working week is one organisation setting, A22). In any
  other optional column, a cell that does not read ("N/A" under Gender) is left out of that person
  with a note on the row, never the whole row (`skip_unreadable_optional`, 25/10/2026): one stray
  cell no longer keeps people off the register on a fresh database.
- **A birthday given as a day and month is kept anyway** (GE, 20/10/2026): on every deploy, loaded
  sheet or not, each DOB cell like `03/07` (day first) is written to `employee.birth_day` and
  `birth_month` (migration `1180`) through `organisation.setBirthday`, for the person it names by
  work email (the cell's own, or the one `roles.json` gives the post), never by staff number, which
  may have moved to somebody else, only when they have no date of birth and no birthday yet. The
  Staff Community celebrations read it (community guide §3 step 3). The log gives counts only.
- **A hire's BVN is written once, by `organisation.setBvnIn`** (AJ, 11/11/2026; `offers.md` §3 step
  6): the hire enters it on their Upload Documents page. It is not an edit field
  (`UPDATE_COLUMNS`), so the audit row says only whether it was set before and that it is now
  (`bvn_entered`), never the number; `hasBvn` answers the onboarding checklist. It stays masked under
  `employee.bank` and is never sent to a model.
- The loader asks the import engine for things no person asks for, as batch options: **keep what
  the app already has** (an existing person is left exactly as People hold them, and the reporting
  line is filled only where it is empty), **the work email `roles.json` gives a post** whose
  sheet cell is blank, and **the sheet's claim on its own staff numbers**. The Import wizard sets
  none of them.
- **A staff number the sheet gives one of its people belongs to them.** The first administrator is
  created before any roster and is given 00001, which the sheet says is the CEO's. A number held by
  somebody the sheet does not name is taken back: that person moves to the next free number from
  `numbering.allocate()`, keeping their record, their login and their roles, and the person the
  sheet names is created on the number it gives them. Two things are never moved: a holder the same
  sheet also names (a sheet that gives one number to two people is wrong, not authoritative, and the
  row is reported), and a person already here under another number. A holder with the row's own
  first and last name is not somebody else: it is the same person, whose work email the sheet now
  spells differently (a corrected domain), and the row is theirs, so nobody moves and no second
  record is made (TB, 19/10/2026). Nor is anybody an earlier roster brought: a row that changes such
  a person's name and email together is reported, never a stranger to renumber (the person keeps
  their number, record and login, and People correct them on screen). A row with no staff number
  whose email matches nobody, while somebody of the same first and last name is on the register, is
  held back as a possible duplicate until it names its Staff ID; and the email `roles.json` gives a
  post is never read as a second person's in that post (25/10/2026). Importing a sheet by hand moves
  nobody: a taken staff number is a problem on the row, as it is on the Add Employee form. Reverting
  such a batch archives the people it created but leaves the holder on the number they moved to; a
  number is given back on screen, not by a revert.
- **A deploy that changes no file changes no record.** The loader keeps the sheet's checksum on its
  batch; a later deploy with the same sheet checks the logins and stops. A corrected sheet loads
  again, adding what is new and leaving the rest alone.
- **The roster makes no department by itself** but the ones `nomenclature.json` names (25/10/2026):
  a Team cell naming any other ("Partnership & Growh") leaves its rows for People, with a warning in
  the deploy log, so a typo never becomes a production department. Nor does it make one of those
  again once its code is held under another name, a department renamed on People · Departments
  (27/10/2026): its rows are left for People the same way. A department is found with case,
  accents and punctuation set aside ("Technology & Back Office Ops" is the TBO). A build with no
  `nomenclature.json` creates every one, as before.
- **A seat People closed stays closed** when the sheet still lists its VACANT row, and a VACANT row
  matches a seat in its own department (or one made before the load and moved since), so one title
  in two departments is two seats (25/10/2026).

### 6.2 Staging demonstration data

`seeds/staging/` loads the mock's records (F13) through each module's service, for every module that
has a backend, so numbers, audit and events are right. The people are the real staff, never the
mock's. Each later module adds its own staging seed when its routes land. Production never runs it.

- `10_staff.js`: the staff roster (§6.1).
- `30_leave.js`: the mock's twelve sample leave requests on the real staff, through the leave
  service (`seeds/lib/leave-sample.js`, shared with the laptop seed `seeds/build/20_mock_data.js`).

### 6.3 Field visibility and capabilities (defaults, editable)

Salary, bank and personal details are visible to Operations & People, Management, Implementation and
the CEO; everyone sees their own. All of it, and who holds each capability, is editable on Roles &
Permissions; a change is a `security` event (the watchers are told).

`0449` seeds the fields: a `field_visibility` row for every role and each of the four field keys
(`employee.salary`, `.bank`, `.personal`, `.statutory`), visible for the three roles and masked for
the rest. Roles add up: a field is masked for a person only when every role they hold masks it, and
a missing row reads as visible. The CEO is never masked. A new role starts with every field masked
and no capability.

**Capabilities are a convention every module follows** (TB, 17/10/2026; README §5.2 is the rule and
the table of every capability, BACKEND_GUIDE §5 the steps). A capability is a named authority inside
a module that its six actions cannot express: everyone views Home, only managers see its Team tab.

- **Code** `<area>.<authority>`, two lower_snake segments, the area being the module key or a named
  part of it (`home.team`, `alerts.clear`). `RoleSave` refuses any other shape, so a three-segment
  code could never be given on this screen.
- **Declared once**, in `src/shared/access/access.catalog.js` `CAPABILITY_CATALOG`, with its module,
  label and description; **seeded** by its milestone's reference seed, inserted only when absent,
  with the roles that hold it by default (`0449`: `announcements.post` and `alerts.clear` to
  Implementation, Operations & People and Management; `1199`: Home's `home.team`, `home.reports`,
  `alerts.manage`, and `alerts.clear` for Heads of Department and Line Managers; `1129`: Mailbox's
  `mailbox.signature` to System Administrator and Implementation, `docs/guides/mailbox.md` §8).
- **Held** through `role_capability` (edited here) or `user_capability` (one person, until an
  optional date). Roles add up: a person holds every capability any of their roles holds. The CEO
  holds every capability without a grant.
- **Checked** on the route after the module grant, `requirePermission(...)` then
  `requireCapability(code)` or `requireAnyCapability([...])`: the grant gives the record scope, the
  capability only says yes or no. `route()` refuses the other order and `middleware/rbac.js` an
  uncatalogued code, at boot.
- **Shown** on `/me` as `capabilities` (`identity.md` §5), which the shell's tab access
  (`app/src/shell/access.ts`) and ⌘K (`src/shared/search/screens.js`) both read.
- **Gated**: `scripts/check/capabilities.js` fails a code the code checks that the catalogue lacks, a
  catalogued code no reference seed inserts (this screen lists only the rows of `capability`, so
  nobody could be given it), and a seeded code the catalogue lacks.

### 6.4 Security rules editable within the floor

Session length, the idle lock, the password minimum and required two-step per role are settings,
edited on Settings · Security. The `.env` values are the floor: a setting can make a rule stricter,
never looser. Required two-step per role (brought forward from M9) makes the next sign-in of a person
in that role set it up. Every change is audited and the watchers are told.

| Rule | Setting | Floor (`.env`) | In force |
|---|---|---|---|
| Session length | `security.session_max_age_min` | `SESSION_MAX_AGE_MIN` | The shorter of the two |
| Idle lock | `security.idle_lock_min` | `SESSION_INACTIVITY_MIN` | The shorter of the two, and never longer than the session |
| Password minimum | `security.password_min_length` | `PASSWORD_MIN_LENGTH` (new, 8 by default) | The longer of the two; applies to the next password each person chooses |
| Two-step required | `role.two_step_required` | none | Any role a person holds that requires it |

A value past the floor is refused with the floor named (`RULE_BELOW_FLOOR`, 422). Each process reads
the rules at most every 30 seconds (`settings.security-rules.js`) and falls back to the floors if the
read fails, so a broken setting can never loosen a rule.

Required two-step: when the password or the PIN is right and the person's role requires two-step
that they have not set up, sign-in answers `{ step: "setup" }` with a 15-minute ticket instead of a
session. The sign-in card then shows the new key as a QR code, takes the app's first code
(`POST /auth/two-step/enrol`), shows the ten recovery codes once and opens the session. While a role
requires it, My Security has no Turn Off and the server refuses one (`TWO_STEP_REQUIRED`). A passkey
counts as both steps. A locked screen cannot run the set-up, so it asks the person to sign out and
sign in again. `identity.md` §3 and §8 carry the sign-in side.

### 6.5 Approvals designer

A flow's stages (approver, a condition on an amount or a number of days, a time limit) are edited as
a new version; open requests keep the version they started on. No drag-and-drop canvas. The leave
flow: line manager, then Operations & People when the request is over the number of days the flow
sets.

As built (17/10/2026):

- **The leave flow** is `leave.approval` (module `people`, context `days`), seeded in `0499` and in
  `shared/workflow/definitions.js` DEFAULTS: stage `line_manager` (the subject's line manager, 48 hours),
  then `operations_people` (the role, 48 hours) when `days > 5`. A subject who reports to a vacant
  seat goes to the first person above the seat (`employee_effective_manager`, organogram guide §6;
  TB, 19/10/2026), and one whose line manager has left (archived, left or suspended) to the next
  active manager above them (JBS Praxis, 24/11/2026; QA BG-005; `migrations/1161`); one with nobody
  active above them goes to the CEO (the engine's rule). The approver is fixed when the stage starts:
  a request already waiting on someone who then leaves is reassigned by Operations & People. The leave module (M1, `src/modules/leave`) opens it with `{ days }`
  in the transaction that saves the request, and copies its outcome onto the request after commit
  (`docs/guides/ess.md` §6). People · Leave decides with the same approve and reject routes.
- **A person the request names** (`employee_in_context`, TB, 22/10/2026; `docs/guides/performance.md`
  §6.13): a stage's approver may be the employee in one of the flow's uuid values (`{ type:
  "employee_in_context", value: "second_level_employee_id" }`), resolved when the stage starts. An empty
  value skips the stage, so the module may leave it out of the context; a stage started with nobody
  named goes to the CEO. Settings · Approvals shows it as Named Person, with the value it reads (Named
  In), offered only on a flow that carries one. Performance's review and commitments flows use it.
- **Editing** changes a stage's name, its approver (Line Manager, a role, one login, the CEO, or a
  named person), when
  it applies (Always, or one comparison on a number the flow carries: Over, At Least, Under, At Most,
  Exactly) and its time limit in hours; stages are added, removed and moved up or down. Save Stages
  writes the whole list as the next version. The flow's key, name, module, values and the timeout,
  approve and reject behaviour of each stage are kept as they are: the code's for a flow it ships, and
  what was set when it was made for a flow made on screen.
- **A flow made on screen** (New Flow, JP, 29/10/2026, owner's decision): `POST /settings/approvals`
  saves a flow nobody has coded yet, as version 1 (`definitions.saveVersion`, event
  `workflow.definition_created`). It takes a name, a module, an optional description, up to 5 values
  (each a name and a type: Money, Number, Date, Text, Yes or No, Person) and one to 10 stages, written
  by the same rules as Edit Stages (`problemsOf`, `assertApproversExist`). The key is
  `<module>.<name in snake_case>` (Petty Cash on `expenses` is `expenses.petty_cash`), never typed
  and never changed; a value's key is its name in snake_case, shown title-cased. A key that already
  exists, stored in any version or shipped in `DEFAULTS`, is refused with `Name already used` on the
  name. Nothing opens a flow made on screen until a module's service calls `openInstance` with its key,
  so the list shows it as **Not Used Yet** (`used` false: the key is not in `DEFAULTS` and no request
  was ever opened on it) beside Active and Needs Fixing; its detail shows its Module and Key for the
  developer who wires it. Its values are fixed at creation (a stage's condition reads them); Edit
  Stages still changes the stages. Who decides is unchanged: the people a stage names, holding
  `approve` on the flow's module.
- A save is refused when the version on screen is no longer the active one (409: someone saved first),
  when a stage names a role or a login that does not exist, or when the engine's rules refuse the
  route (422 naming the problem). Each save is the event `workflow.definition_saved`, so the Audit Log
  shows the stages before and after.
- A flow stored before the rules (`3099`'s `employee_consequence`) is listed with Needs Fixing, and
  saving it is refused until every stage is valid.
- **Who decides**: the people the current stage names, and only while they hold `approve` on the
  request's module; nobody decides their own request (the CEO excepted, who may decide any stage).
- **People an approval excludes** (TB, 20/10/2026, for attendance's temporary sites, attendance.md
  §6.11): a module may name, when it opens the approval, employees who never decide it whatever role
  they hold (`openInstance({ exclude_employee_ids })`, kept on `workflow_instance.excluded_employee_ids`,
  migration `1455`). The engine refuses them on every stage (`canAct`), My Approvals, Need You and ⌘K's
  Waiting on You leave the approval out for them (`waitingOnClause`), and the stage's notice skips them
  (`recipients`). The CEO is excepted as above. A temporary site excludes everyone on it, so a
  colleague on the site who holds Operations & People cannot approve it; every other approval
  excludes nobody.

### 6.6 The org tree

Org Chart and Organogram read the whole tree in one `completeQuery()` with a ceiling of 2,000 people
and the `// pagination:complete` marker (BACKEND_STRUCTURE §16.3). Vacant seats are part of it.

Team scope (`shared/rbac/grants-cache.js`), the line-manager approver (`shared/workflow/approvers.js`),
the notifications that reach a person's managers (`shared/notifications/fanout.js`) and search's
"manages people" read the same tree through `employee_effective_manager`: someone under an empty
seat answers to the first person above it (TB, 19/10/2026), and someone whose line manager has left
to the next active manager above (JBS Praxis, 24/11/2026; `migrations/1161`). A seat's line or status changing bumps
the team cache as a person's line does. A loop is refused whether it runs through people or seats.

### 6.7 Search reaches everything

⌘K finds screens (with synonyms), actions (Add Employee, Import Staff, Invite, Clock In, Request
Leave, Change Password, Set PIN, Mark All Read, and each screen's New action), employees (name,
staff number, work email, phone), logins, departments, and the records of every later module,
each by the reader's permissions, 25 a page grouped by kind. **Every new screen, action and record
type must be searchable**: the search coverage gate (track D) fails a screen in the route map, an
entity type in `ENTITY_ROUTES` or a screen's New action that search cannot reach, unless it carries
a written `search:none <reason>`. CLAUDE.md says so.

As built (17/10/2026):

- `GET /search` answers in groups, each the first page of 25: **Screens** (every tab of the staff app by
  its name, its module or a synonym: "holiday" finds My Leave), **Actions** (Add Employee, Import Staff,
  Start Import, Invite User, New Role, New Holiday, New Flow, Add Role, Clock In, Request Leave, Change Password,
  Set PIN, Mark All Read, Notification Settings, Turn On Notifications, Send Test Notification, Use
  Dark Theme, Use Light Theme, Change Density, Install App, Refresh Screen, Reload App, Sign Out, Add
  Work Site, Add Temporary Site), then
  one group per kind of record from each `<module>.search.js` (Employees, Departments, Open Seats, Users,
  Roles, Numbering, Holidays, Approval Flows, Imports, and each later module's).
- **Waiting on You** comes first: the requests waiting on the reader's decision (the My Approvals list),
  shown with nothing typed and found by flow, subject or requester when typing. A result opens the record
  the request is about. Its provider answers an empty line (`empty`) and is placed first (`pinned`).
- Screens and actions forgive one slip in a word of four letters or more ("payslp" finds My Payslips),
  ranked after every exact match. Records already forgive typos through trigrams. With nothing typed it offers the screens and actions; `type`
  pages through one group.
- Employees are found by name (first, last, middle or preferred), staff number, work email, post or
  work phone; an open seat by its title or department, opening the Organogram focused on it. A term made of digits,
  spaces and + ( ) - (four digits or more) is compared with the phone digit for digit, a leading local
  0 dropped, so 0803 123 4567, +234 803 123 4567 and the last four digits find the same person
  (`phones` in `shared/search/provider.js`). Masked numbers (personal, next of kin) are never searched.
- A screen or an action is offered only when the shell would show its tab to the reader
  (`shared/search/screens.js` mirrors `app/src/shell/access.ts`; a Home tab the shell shows locked,
  ⌘K hides) and they hold the grant it needs. A
  record group runs only for a reader with `view` on its module, within their scope.
- The people lead the records: the Employees provider is marked `lead`, so a name typed finds the
  person before the days, leave and requests about them. A record a person has one of every day is
  capped (`cap` in `shared/search/provider.js`): Attendance Days and Attendance Exceptions list at most
  three, best and newest first, and never page past them; People · Attendance holds the rest. Each
  reads as the person, then the status or exception and the full date ("Present · 26/10/2026",
  "Missing Clock-Out · 26/10/2026"), in the result's visible words and so its accessible name. A capped
  group may end with the way to the rest (`more: { type, id, title }`): Attendance Days end with All
  Days of each person they listed, a row of the route map's `attendance_days` opening that person's
  days on People · Attendance (`?person=`). A provider declares its `more` type beside its own
  (`types`), and the search coverage gate reads both.
- Nothing that would open Coming Soon is offered (F14). The API leaves out a record group whose type
  opens on a screen that has not shipped, a screen and an action that would land on one, and a Home
  card counting a module that has not (`shared/delivery-plan.js`), so a group's page of 25 counts only
  what opens. The app checks the same hits by the same rule (`useOpens` in `app/src/lib/plan.ts`;
  `app/src/shell/Search.tsx`), which covers the in-browser mock. Before Milestone 8, ⌘K finds no
  Expenses screen, request or card.
- A record group also stands down while its feature is switched off: a provider's `available(client)`
  (`shared/search/provider.js`) is asked before its query, and false leaves the group out for
  everyone (Home Locations while the Attendance policy's Home Location is off, `attendance.md` §1.3).
- **Warmed at boot** (QA BG-049, 25/11/2026). Before the API listens, `src/server.js` runs
  `shared/search/warm.js`: each provider's own `warm()` (the User Guide's group reads and word-indexes
  the chapters, about half a second), then one pooled connection opened and pg_trgm looked up (and,
  when it is there, one similarity asked so its library is loaded). The first search after a restart
  no longer pays for it. Warming never stops a boot: it waits 10 seconds at most, and a step that
  fails or a wait that runs out is logged ("search: warming took too long; the API listens
  regardless") and the boot carries on; "search warmed" logs the time and each step. The p95 of
  `GET /search` on staging is read from the request log after a deploy; none was measured from the
  build session.
- Work a provider needs from outside the database is its `prepare({ term, user })`, run for every
  provider that will search before the transaction opens, so no connection waits on a network
  call; what it returns reaches its search as `prepared`, and one that fails costs only itself. The
  User Guide's group asks for a term's vector there, for three words or more (`user-guide.md` §6.8).
- A type word at either end of the line ("login halima", "staff ada") narrows the records to that
  type; the screens and actions are still matched on the whole line.
- An action opens its screen asked to start it: `?action=new` runs the screen's New action
  (`useScreenAction`), another word runs what the screen names with `useUrlAction` (`password`, `pin`),
  and `?importer=employees` opens the Import wizard. Clock In, Mark All Read and the three
  notification actions run in the app itself (`docs/guides/notifications.md` §9), and so do Refresh
  Screen and Reload App (`run` `refresh` and `reload`, FRONTEND_FOUNDATION F28): the same refresh in
  place as the pull and the refresh button, and the same reload as holding it, which a person using a
  screen reader reaches here.
- An address that opens a form may also fill it: Praxis AI's screen buttons add the form's own fields
  (`?new=1&starts_on=2026-10-26`; `useNewLink` opens a screen's New action on `new=1`), checked by
  the contract's `<Thing>Prefill` schema. The form
  reads them as it opens and takes them out of the address (`useAddressPrefill`,
  `app/src/shell/screen-action.tsx`), so Back and a reload do not fill it again; nothing is saved
  until the person presses the form's button (`docs/guides/praxis-ai.md` §6.4). Add Employee and
  Request Leave read it; Record Leave on People · Leave never does.
- **The gate** (`scripts/check/search-coverage.js`): every screen in the route map has a search entry
  whose label equals the shell's; every entity type in `ENTITY_ROUTES` is declared by a provider or its
  line carries `// search:none <reason>`; every `useScreenAction({ label })` in the app is an action in
  `shared/search/actions.js`. A type marked `not built yet (src/modules/<m>)` fails once that module has a
  controller and a repo, and a marker on a type a provider declares fails as stale. `npm run new:screen`
  adds the new screen's search entry.

### 6.8 Settings screens not in this guide

Integrations (#77) has its own guide, `docs/guides/integrations.md`, and Notifications (#74)
`docs/guides/notifications.md`. Appearance (#75) is §6.15 here. Attendance Policy
(#73) is dropped (TB, 20/10/2026): every policy, the Attendance policy included, lives on Knowledge
Hub · Policies (`docs/guides/policies.md`). Settings · Approvals lists the Policy Approval route
(`policy.approval`, seeded in `1396`: one stage, the CEO) and, from attendance's PR 4, the Temporary
Site route (`attendance.temporary_site`: one stage, Operations & People), both changed there like any
other.

### 6.9 What a document's status means (TB, 17/10/2026)

One status per row of a Vault list, worked out from the record rather than stored, so nothing can
drift from the file:

| Status | When |
|---|---|
| Missing | People asked for it and it has not been given |
| Signed | The document is locked: signed, sent or filed, and it can never be replaced |
| Expiring | Its expiry is inside 60 days |
| Verified | People have looked at the file and accepted it |
| Awaiting Verification | Uploaded, not yet looked at |

Signed wins over Expiring, and Expiring over Verified, because the more urgent fact is the one a
person needs. **Verification is a person's judgement, not the virus scan**: `scan_status` says the
file is safe to open, never that the right document arrived, so `document.verified_at` is its own
column (migration `0350`). A request (`document_request`, the same migration) is cancelled, never
deleted, so the ask stays on the record.

### 6.10 Access levels on Roles & Permissions (TB, 18/10/2026)

The API keeps a grant as its six actions and a record scope (§5, `access.js`). The screen shows each
module's actions as one **level** plus two add-ons, and turns a level back into actions when it saves.
Nothing about levels is stored, so the matrix, the AI read and every permission check are unchanged.

| Level | Actions it stands for |
|---|---|
| No Access | none (the grant is left out of the save) |
| View | view |
| Add | view, create |
| Edit | view, create, edit |
| Full | view, create, edit, delete |

**Approve** and **Export** are separate switches beside the level, because the seeded roles hold them
apart from delete (Management may view and export Settings, a Line Manager approves People without
editing it). A grant whose actions fit no level (edit without create, say) reads **Custom** and keeps
its actions until a level is picked for it. Self-Service is always Own records (`own_only`).

The screen, decided with TB on 17 and 18/10/2026 from three drawn options for each shell:

- **Desktop: split view.** The roles on the left (paged at 25, searched by the server), the role in
  view on the right with Access, Details and People. A role opens read first; Edit Role turns each
  module row into its level, records and add-ons. Roles and Matrix switch at the page head; the
  matrix shows each cell as a level meter with its short level and letters.
- **Phone: by level.** A role opens full screen with its modules grouped Full, Edit, Add, View and
  No Access as chips. While editing, a chip opens a sheet to move the module to another level and set
  its records, Approve and Export. No matrix on a phone.
- **Letters.** Where space is short (phone chips, matrix cells) a module carries T (Team), O (Own),
  A (Approve) and X (Export); none means All records. Each letter is a help term (hover on desktop,
  tap on a phone), with a one-line key above the chips or the matrix.
- **Review before save.** Save Role (Create Role for a new one) first lists what the role gains,
  loses and changes per module, field and capability, and how many people it reaches.
- **Unsaved edits.** Choosing another role, switching to the matrix, starting a new role or leaving
  the screen asks once: Keep Editing or Discard Changes. Closing the tab asks through the browser.
- **New Role.** Step 1 in a modal: Role Name and Start From (an existing role, or Blank). The role
  then opens in place, editing, through Access, Details and Review, and ends on Create Role.
- **People.** Who holds the role, from `GET /users?role=`, 25 a page; roles are still given on
  Settings · Users. The role's summary (what it changes, reads and approves, and whether salary is
  masked) sits behind an ⓘ beside its name.

### 6.11 Brand files (TB, 19/10/2026)

Settings · Organisation holds the company's three brand files, each optional, each one upload
(purpose `brand`: PNG or WebP with a transparent background, at most 5 MB; the `brand` image profile
keeps it a PNG, never corrects its colours and fits it within 2000 px). Uploading one replaces it at
once (no Save) and Remove clears it; the old document stays in the vault, as every replaced file
does. What changes with each, from the next thing made:

| File | Where it goes | Until it is uploaded |
|---|---|---|
| Logo (City Green, for white paper) | Letterheads and every PDF `documents.generate` renders | `assets/brand/logo.png`, else the company's name set in the letterhead's own type |
| White Logo (for Deep Green) | The email signature's band (`docs/guides/mailbox.md` §3) and the header of system mail, both as an inline picture | The drawn pin with the company's name on the signature; the name in text on system mail |
| Icon (the pin) | The signature's band beside the company's name when there is no White Logo | The app's drawn pin |

The Icon is drawn on Deep Green, so it must read on a dark ground (the yellow pin does). The app's
own icons (the favicon, the home-screen icon) are files in the release, which phones keep, so they
change with a release, not with this screen.

### 6.12 Exports and downloads (TB, 19/10/2026)

Every Export and Download button makes its file for the person who pressed it and saves it on the
device they pressed it on. Nothing pressed is emailed. Only a report schedule's files go by email
(`docs/guides/home.md` §6), because nobody presses anything when a schedule fires. Decided by TB on
19/10/2026; before that every export was emailed and arrived in the Mailbox.

- **One path** (`src/shared/documents/exports.js`, BACKEND_GUIDE §4). The request reserves the
  file in its transaction beside the module's own event (`exports.reserve()`; a PDF is
  `documents.generate()`, pending the same way) and answers 202 `ExportFile`
  (`document_id`, `file_name`, `status` pending). The module's outbox handler makes it after commit
  (`exports.make()`: built as the person who asked, filled, done) or fails it (`exports.fail()`:
  the asker no longer active, or the outbox's last attempt). The screen waits on
  `GET /exports/:id` (the asker alone) and downloads `GET /documents/:id/content`.
- **Which buttons.** Export Month (My Attendance), Export Register (People · Attendance), the Audit
  Log's Export, Download PDF (Org Chart and Organogram, and Praxis AI's Overview, drawn in the worker
  with the asker's rights at the build: `praxis-ai.md` §6.19 item 8), Download My Data, Download Their Data. A
  report run somebody pressed for (Run Now, the Overview's Export, My Workspace · Analytics' Export) is a numbered run, not an
  export: its screen waits on the run (`GET /home/report-runs/:id`; the Overview's own run on
  `GET /home/overview/export/:id`, which Staff may read without `home.reports`) and downloads its
  file the same way. The screens of later milestones (Payroll, Expenses, Partnerships,
  Performance, Recruitment, Praxis AI) already call the shared `ExportAction`
  (`app/src/features/shared/sections.tsx`), so their exports arrive on this path when their
  modules land.
- **The wait is the app's, not the screen's** (`app/src/api/exports.ts`). It looks soon, then every
  few seconds, and gives up after five minutes. Someone who moves to another screen still gets the
  file, and its toast, wherever they are in the app; someone who closes the app gets nothing and
  presses again. Export Register's sheet closes once the request is taken, so nobody is held in it.
- **On the device** (`app/src/api/download.ts`). Desktop and Android: the browser's own download,
  into Downloads. An iPhone or iPad app opened from the home screen, which cannot save a download:
  the share sheet, whose Save to Files keeps it; when the press is too long ago for the share sheet,
  a toast offers Save File for one more tap.
- **Kept a day.** An export's document type says `export: true` (`attendance_export`,
  `audit_export`, `data_export`, `org_chart`): restricted, never locked, and removed from the vault
  24 hours after it was made by the `export-cleanup` job (every hour), long enough to download it
  again. Who asked for what stays on the event log and the audit ledger. A report run's file is not
  an export: it stays on Recent Runs.

### 6.13 Address search, maps and a worksite's address (F21, 19/10/2026; F27, 20/10/2026)

Every address a person enters is **picked, never typed**: `docs/guides/addresses.md` holds the rule,
the inventory of every address field, the signed place, the instant search, the pin and the outage
path (TB, 20/10/2026). What stays here is how maps first came in:

- **The key** stays on the server: the browser asks our API (`/api/v1/maps/...`), never Geoapify.
  It is kept on Settings · Integrations, encrypted, with a Free or Paid plan and a daily limit, read
  at each call through `shared/integrations/settings.js`; on the Free plan the limit stops real use
  (`shared/integrations/quota.js`, `docs/guides/integrations.md` §6.12); the server file's `GEOAPIFY_API_KEY` is the fallback, and
  every search, pin and tile is counted (`docs/guides/integrations.md` §6.9).
- **Tiles** (decided 19/10/2026): the tile route is signed in like every staff route, and an image
  request carries no token, so `MapView` takes `loadTile` and fetches each tile with the session
  (`fetchBlob` in `app/src/api/download.ts`), drawing it from the bytes. Nothing about the map is
  public, so nobody outside spends the quota. One style, `osm-bright`, to zoom 20; the server keeps
  about 300 tiles for a day and the browser keeps each for a week. On the in-browser mock there are
  no tiles and the map draws its points alone.
- **A worksite's address from its point**: when People type a worksite's coordinates or tap its map
  and the address is still empty, the form asks `GET /maps/pin` after a 600 ms pause and fills the
  address with the signed place it names; an address already chosen is never replaced, and an
  existing worksite opened for a change is not looked up.
- **A home keeps the coordinates of its reading**: a picked address never moves the point a punch
  is fenced on (attendance.md §6.10). A clock-in's point is never sent to the provider, and
  `LocationLabel` is not used on attendance screens.

### 6.14 System mail to MyCity's own domain (TB, 20/10/2026)

Before system mail goes out, each recipient's domain is route-checked
(`services/mail/deliverability/route-check.js`): a relay that hosts a domain's website while its
MX points elsewhere would keep the message in a local mailbox and report success, so that send
fails with `MAIL_ROUTE_TRAPPED` and is reported in Settings · System Health.

`mycityapp.io` has that shape and is not a trap: its MX is Namecheap's spam filter
(`mx1-3-hosting.jellyfish.systems`), which passes mail back to the mailboxes on the same cPanel host
that system mail is sent through and the Mailbox module reads (`docs/runbooks/dns-and-mail.md` §4).
DNS cannot tell the two apart, so the domains whose mailboxes are on the relay are named in Local
Domains on Settings · Integrations' System Sender (`SMTP_LOCAL_DOMAINS`, default `mycityapp.io`, is
the fallback) and are not checked. Every other domain still is, and a
trapped one is still refused. Today's failed digests are not sent again (a digest day already passed
is not sent late, `notifications.md` §11).

Mail to a `mycityapp.io` address is delivered on the host itself, so the address must exist there,
as a mailbox or a forwarder (TB, 21/10/2026). One that does not is refused at once with cPanel's 550
("The mail server could not deliver mail to … The account or domain may not exist"), which the
System Sender lists as a Refused Address and never retries (`integrations.md` §6.16); the cure is the
mailbox in cPanel, or the right address in People (`docs/runbooks/dns-and-mail.md` §5).

### 6.15 Appearance (TB, 21/10/2026; FRONTEND_FOUNDATION F30)

At the Milestone 1 handover (21/10/2026) Edidiong and Cynthia asked for the dark theme on charcoal,
black or dark grey, the green kept as a highlight, and samples to choose from first. TB's twelve
answers that day decided what Settings · Appearance is. It changes **the hub only**: the public site,
documents (PDFs print in Geist on paper) and email are untouched, and the light theme stays
MILESTONES §5.1.

- **The dark palette is four colours**, pasted as `#RRGGBB` (or without the `#`, any case):
  Background, Card, Brand Green (links, highlights, the selected item's text) and Primary Yellow
  (buttons, the focus ring). Everything else is worked out by fixed maths in the contract,
  `packages/contract/schemas/appearance.js` `deriveDark()`, never by a model: a menu a step above the
  card, the hover two steps above, a recess below the page; near-white inks tinted by the background's
  hue; dividers faintly in the green and control outlines at 3:1; the rail in the card's colour; each
  status colour on a dark tint of its own hue. Each ink is then lightened, and each tint darkened, half
  a point at a time until every pair the screens use (`pairs("dark")`, the table gate 14 reads) keeps
  4.5:1; what moved is listed with the value it started from. A background or card too light for white
  text (luminance over 0.04 or 0.06) reads "Too light for dark", a yellow too dark to carry text "Too
  dark for buttons", a value that is not a colour "Use #RRGGBB", each on its own field.
- **The presets** are Deep Green (MILESTONES §5.2's own four, and tokens.css's dark block, which
  `tokens.test.ts` holds equal to `deriveDark()` of them), Charcoal, Black and Dark Grey, the samples
  in `docs/MyCity-ERP-Documents/dark-theme-samples.html` (written by `scripts/gen/dark-theme-samples.js`
  from the same maths, and held current by `tests/unit/appearance-contract.test.js`). Picking one fills
  the four fields; Deep Green saved is MyCity's own again.
- **Kept as `setting` rows**, no table of their own: `appearance.dark` (the four; none is Deep Green),
  `appearance.dark_previous` (`{ seeds, replaced_at }`, what Restore Previous brings back; a restore
  swaps the two), `appearance.fonts` (`{ heading, body }`; none is Geist for both),
  `appearance.theme_default` and `appearance.density_default` (none is Follow the Device and Compact).
  The derived tokens are never stored: they are worked out on every read, so a token the maths gains
  later reaches a palette saved before it. `settings.appearance.js` is the one reader and writer.
- **Fonts** are a vetted list, each self-hosted in `packages/ui` (`lib/fonts.ts`): Geist, Inter, IBM
  Plex Sans, Plus Jakarta Sans, Source Sans 3 and Open Sans, every one covering 400 to 700 with
  tabular figures. Lato, offered in the questions, was left out: it has no 600, the weight every title
  uses. A face other than Geist loads only when chosen, as its own CSS chunk, and is never precached.
  Titles (headings and the copy gates' title slots) take the Heading Font, everything else the Body Font.
- **The defaults**, Theme for Everyone and Density for Everyone, apply to a person who has chosen
  neither on this device; a person's own choice always wins (`applyDefaults`).
- **Text Size** is each person's own (Small, Default, Large, Largest; `mc-text-size` on the device, as
  density is): it scales the type, and on desktop the controls and rows with it (`--text-scale`); a
  phone keeps 16 px fields and 44 px targets. It is chosen from the account menu, More and ⌘K, never on
  Settings · Appearance. Corner radius is not configurable.
- **Who**: anyone who may open Settings sees it; `settings` edit changes it, after a fresh sign-in
  (`security.assertFresh`, as a key on Integrations), since one save repaints the hub for everyone. Each
  change is `settings.changed` (entity `appearance`, the parts before and after) for the Audit Log;
  saving what is there records nothing.
- **Reaching every screen**: `/auth/me` carries `appearance` (the dark tokens when the palette is not
  Deep Green, else null; the fonts; the defaults). `lib/appearance.ts` writes them into one `<style>`
  whose selectors outrank tokens.css's, and keeps that CSS on the device, so `app/public/boot.js`
  paints it before the bundle loads. Someone else's hub picks up a new palette at their next sign-in
  or reload.

### 6.16 Employee creation, audited (JBS Praxis, 25/10/2026)

Every path that makes an employee or their login was audited on 25/10/2026: People · Employees'
Add Employee and Edit, `POST` and `PATCH /employees`, the service and repo, the staff importer and
the roster loader, create-admin, and the logins that follow (`docs/guides/identity.md` §6). Add
Employee could not save at all: its form held `home_address: ""`, which the contract (a picked place
since F27) refuses, so the last step's whole-form check failed on a field no step shows and nothing
happened. Edit failed the same way. These are the rules now, each held by a test.

**Nothing is refused only at the end.**

- A form holds only the fields it shows; each wizard step (Person, Job, Pay and Bank, Tax and Pension,
  Next of Kin) checks every field it shows before Next. An empty required field reads Required (it read "Check
  the format"), on every form (`useContractForm`).
- Every rule a form can know is the contract's, so it is marked as the field is filled: a contract,
  probation or confirmation never ends before the start date and a birthday comes before it
  (`employeeDateProblems`, also on create-admin's `AdminBootstrap`); gross pay is never below zero,
  and a minus typed or pasted into it (or any `MoneyField`) stays on the field and reads Not below
  zero, never dropped (-100 once became 100); an empty optional reference (line manager, worksite,
  staff number) is not given.
- **Legal rules on the record, each with its source** (QA BG-043, BG-044, BG-045; JBS Praxis, 25/11/2026;
  `docs/qa-audit/LOW-ITEMS-PLAN.md`, Research for PR 2; checked 25/11/2026 from the primary texts):
  - *Nobody starts before their 18th birthday.* The Child's Rights Act 2003, s.28(1)(b): "no child shall
    be ... employed to work in any capacity except where he is employed by a member of his family on light
    work of an agricultural, horticultural or domestic character"; s.277: "'child' means, a person under
    the age of eighteen years" (PLAC copy, https://placng.org/lawsofnigeria/laws/C50.pdf). Lagos State's
    Child's Right Law, Cap. C7, s.25(1)(b) says the same and s.261 defines a child as "a person under the
    age of eighteen (18) years"
    (https://sabilaw.org/wp-content/uploads/2022/04/Childs-Right-Law-of-Lagos-State-2007-1.pdf). The
    Labour Act, Cap. L1, s.59 could not be read (the online copy refused automated reads); the Act's
    s.28 is the stricter rule. So a start date before the person's 18th birthday is refused on Start
    Date, "Under 18 at start" (`employeeDateProblems`, `MINIMUM_START_AGE`), on Add Employee, Edit
    Record (a moved start or a corrected birthday), create-admin, the importer and Praxis AI's cards; a
    record with no date of birth is not checked. Someone born on 29 February turns 18 on 1 March in a
    common year.
  - *Pension PIN: "PEN" then digits.* PenCom's Revised Guidelines for Retirement Savings Account
    Registration 2019, §5.3.13 and its sample file, show every RSA PIN as "PEN" followed by digits
    (https://www.pencom.gov.ng/wp-content/uploads/2019/06/REVISED-RSA-REGISTRATION-GUIDELINES.pdf) and
    publish no length, so none is enforced beyond the field's 30 characters. A lower-case "pen" is read
    as "PEN"; anything else is refused "PEN then digits" (`pensionPin`).
  - *Tax ID: no format check, because the law gives none.* The Nigeria Tax Administration Act 2025
    (Official Gazette No. 117, 26/06/2025; https://gazettengr.com/wp-content/uploads/NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf),
    ss.4, 7 and 8, requires a Tax ID and says how it is issued and used, but prescribes no format. The
    field keeps today's rule: letters, digits and hyphens, at most 30 (`statutoryNumber`, as the NHF
    number does, which no research was asked for).
  - *Gross Monthly below the minimum wage is warned of, never refused.* While a Minimum Wage version is
    in force (Payroll · Configurations, `docs/guides/payroll.md` §6.12, with its own source), Add
    Employee and Edit Record show "Below the minimum wage of ₦…" under Gross Monthly
    (`GET /employees/minimum-wage`, `people` view; `statutory.rates.minimumWageOn`) and save it all the
    same; a payroll run then warns for each person paid below it (`BELOW_MINIMUM_WAGE`, payroll §6.15).
    With no version in force nothing is said. MyCity staff seeded from `seeds/staff/` carry no Tax ID,
    pension PIN or year of birth, so none of these rules touches the roster load.
- Someone who works On Site or Hybrid names their worksite (`EmployeeAdd`, the route's body; JBS
  Praxis, 25/10/2026), so they can clock in on day one. A roster load and create-admin use
  `EmployeeCreate`, which does not ask: people arrive before any worksite exists. Edit asks only
  when it moves the pattern or the worksite (`EmployeeUpdate` when both are sent, the service
  against the stored worksite otherwise, `WORKSITE_REQUIRED` on `worksite_id`), so a roster record
  made before its worksite existed is still corrected elsewhere. Edit's toast names the person as
  saved.
- A refusal from the server names its field, and the wizard goes back to the step that holds it;
  one with no field (a lost connection, a server fault) is one line above the footer. The service
  checks what the database used to refuse without a field: a department or worksite not in use, a
  line manager who is not active (archived, left or suspended; also on Change Reporting Line), dates
  out of order (a correction answers for the dates it touches), a work email another person's login
  still signs in with ("Used by a login"), an archived holder of the email ("Archived record:
  restore it instead"), and two saves racing for one email or staff number.
- Someone who may only view the register is told so on the first step ("You can view employees but
  not add them"), when Praxis AI's Add Employee link opens the form for them, or when the server
  refuses mid-save because their role changed.

**Fields a role hides** (JBS Praxis, 25/10/2026). `/auth/me` carries `hidden_fields`, the record
fields the person's role masks; Add Employee and Edit leave them out, and the API refuses a write to
one (403 `FIELD_RESTRICTED`, the field marked Not yours to set; `field-mask.assertWritable`). A
person's own record and the CEO are never refused, as they are never masked.

**Edit sends only what changed.** A field emptied on Edit is cleared (the contract's `clearable`
fields send null; the repo writes it), and a field left alone is never sent, so a stored value from
an old import never blocks a correction elsewhere. Start Date, Middle Name, Gender, Date of Birth,
Worksite and Next of Kin are editable there now.

**The staff-number counter reads only its own numbers.** A staff number counts towards the counter
only in the scheme's shape, at most two digits past its padding (`numbering.sequencePattern`): a
phone number typed as a staff number used to push every later number past eight billion. A given
number moves the counter before the record is written, in the same order allocate takes it.

**Bulk: the staff importer and the roster.** The same audit read every path a sheet takes (Settings
· Imports, the engine, the employees importer, the roster loader, the names step). Beside §6.1's
rules for the roster:

- Columns are matched in two passes, a column's own name before any alias, so "Designation" takes
  the job title when a "Title" (Mr, Mrs) column stands before it, and "Work Email" beats a personal
  "Email". "ID" and "Number" are no longer staff-number aliases (a NIN column took them).
- A Name cell is tidied before anything compares it: a title before the name goes ("Engr.", "Mrs",
  "Dr" and the rest), and a word in capitals or small letters is put in name case. A manager is
  found written in full or by first and last name (a middle name on record no longer hides them),
  hyphens and apostrophes aside, and only among active staff; a first name alone counts only when
  nobody else has it and the post beside it is theirs.
- Cells: a phone in a number cell is read (it was given a leading 0 and refused), a year alone in a
  date column is refused (1991 read as 13/06/1905), and the ways sheets write a choice (FT,
  Contract, Onsite, WFH, F, M) are read without being offered as choices.
- Revert undoes what it did: a person written in the first pass whose line could not be set is a
  warning (it was an error the revert skipped, leaving them live); a revert puts back the reporting
  lines and clears what the import filled into empty fields; a person the import made who has since
  got a login, a leave request or a clock-in is not archived (the revert is refused, naming the row);
  a seat changed since blocks it too. A re-org that swaps two managers is tried again after the
  other rows, so the order of the sheet no longer makes a false loop.
- The Imports screen: the preview lists Problems or Changes (each changed row names its fields),
  the row's status reads in words, a refusal reads with its column's label and the service's own
  sentence ("Staff Number: Staff number 00012 belongs to ..."), a commit refused for problems reads
  the counts again and offers Commit Valid Rows, a new value to tick is named by its field ("New
  Department"), and a sheet whose row of column names was not found can name it (Column Names Row).
  A restricted column (bank, personal) is blanked in the preview's rows for a reader masked from
  it, as the error file blanks it.
- Left, each named: the staging seed still writes vacancy, budget, expense and partner rows with
  raw SQL (`seeds/staging/lib/forward-rows.js`; those modules now have services, staging only); a
  date column that mixes month-first dates is still read day-first where it can be; two VACANT rows
  with one title in one department are one seat; a dry run still stores the sheet; the roster's
  new rows after a names version is applied keep the sheet's titles.

**Smaller.** The audit row of a create and a correction holds every field the write touched (salary,
bank and dates included; the Audit Log masks them per reader), so History names a confirmed
probation. History (and My Profile's Record History) names each field as the record's screens do,
"Record changed: Bank, Account Number", never a column's key: one map in the contract
(`EMPLOYEE_FIELD_LABELS`, `employeeFieldNames`), read by the API and the mock; a key with no name
there reads as words. Each event on the record reads in plain words too (`employee-360.service.js`
`HISTORY_WORDS`): every key emitted on the employee entity has its own, reminders kept and worded
("Reminded to send commitments", "Probation end reminder sent"), any other declared key its event
catalogue summary, and an unknown one "Record changed"; a key is never shown as it is stored
(JBS Praxis, 25/11/2026; QA BG-060; `organisation.test.js` reads every emit on an employee from
the source). Both History tabs date each change in Lagos time with its time (QA BG-046). Phone accepts the ten digits the field invites after +234 and shows a stored number
without repeating the code. Account Number keeps digits only. The Wizard keeps focus in the field
being typed in (a parent re-rendering pulled it to the step's heading after each key).

### 6.17 A record opens in a sheet on a phone (JBS Praxis, 25/10/2026; FRONTEND_FOUNDATION F31)

On a phone, People · Leave put a tapped request's card under the list, where nobody saw it open. JBS
Praxis's four answers that day (FRONTEND_FOUNDATION §5) made it a rule for every screen of both apps:

- **On a phone a tapped row opens its record in a bottom sheet** (the shared `Modal`; a full sheet for a
  payslip, a letter or a document). The list stays where it was underneath, Back and a drag down close
  it, and nothing opens until a row is tapped: a screen's first pick (the first waiting request, the
  summary's focus) is a desktop convenience only.
- **On desktop the list and the record stay side by side** from 1181 px; between 761 and 1180 px, where
  two columns do not fit, the record opens in the centred dialog. A record the desktop layout places
  elsewhere (under the list beside a chart, above it) stays there.
- **One way to build it**: `ListDetail` from `@mycity/ui` for a list beside its record, `DetailPane` for a
  record placed elsewhere, and `useSideBySide()` before showing a first pick. A screen never stacks a
  list and a record card in a `Grid` itself.
- **Held by gate 11**: at phone size `check/two-shells.js` taps each screen's first two rows that open
  something (DataView's cards, TapList's rows and Kanban's cards mark theirs) and fails a screen whose
  record lands in the page. There is no exemption line.
- **Not affected**: a record with its own screen (an employee's record, a partner's 360) and a reader
  that fills the screen (`SplitPanes`: the mailbox, chat, Settings · Roles).

### 6.18 A select's server list loads as it scrolls (JBS Praxis, 28/10/2026; FRONTEND_FOUNDATION F32)

Asked from Performance · Goals, whose Function select is fed by People · Departments: it read one page
of departments, active and retired together, so a 26th department would never have been offered.
About thirty selects across the hub read their options that way. JBS Praxis's answers that day:

- **Every select whose options come from a server list loads them 25 at a time**: the first page as it
  opens, the next as the menu nears its end (a scroll, or the arrow keys moving past the rows in view),
  and at once when it opens too short to scroll. On a phone the same happens in its bottom sheet. A
  spinner row ends the list while more wait; assistive technology reads the rows alone.
- **It looks as it did**: the same select, with no search box and no new control. Loading every page
  before the menu opens was turned down (FRONTEND_GUIDE §4 forbids it).
- **A saved value on a page not loaded yet still reads as itself** where the record names it
  (`valueLabel`: a line's key result and KPI, a vacant head or line-manager seat, an approval stage's
  role, a 360's partner, the quarter in view).
- **One way to build it**: the list read with `useInfinite` (now with an optional `sort`), and
  `paging(list)` from `app/src/features/shared/wire.ts` spread on `SelectField`, `FilterSelect` or
  `InlineSelect`, which pass `more` and `onMore` to `SelectMenu`. Goals and KPIs ask for active
  departments on the server instead of dropping retired ones from the page they had.
- **Not changed**: the pickers (`PersonPicker`, `RecordPicker`) keep their search and first 25 matches;
  lists a rule bounds need nothing (a quarter's review rounds, at most three; Why Late's reasons, at
  most `LATE_REASONS_MAX`); chips are not selects (Staff Community's and Policies' department chips
  still show one page).

## 7 · Events, jobs and notifications

| Event | Track | Follow-on |
|---|---|---|
| `employee.created`, `employee.updated`, `employee.archived`, `employee.restored`, `employee.reporting_line_changed`, `department.*` | A | Search reindex; the team cache version (`grants-cache`) on a reporting change |
| `import.committed`, `import.reverted` | B | The person who ran it is told (`imports.events.js`) |
| `document.stored`, `document.superseded` (the vault's own) | B | Scan and derive (existing jobs); a PDF's page count and first page (`media-derive`) |
| `document.derived` (the vault's own, 19/10/2026) | B | A file's sizes, poster or first page are ready: the owning module's handler tells its screens (Staff Community pushes the message again, so its bubble draws them) |
| `document.requested` | B | The employee it is about is told; the notice opens My Documents |
| `document.verified`, `document.request_cancelled` | B | Audit only |
| `role.*`, `permission.changed`, `field_visibility.changed`, `capability.changed`, `settings.security_changed` | C | `security: true`: the watchers are told; the grants cache cleared |
| `settings.changed` (organisation, working week, holidays, numbering, appearance) | C | Audit only; the working week and holidays clear the calendar cache; an appearance change reaches each hub through `/auth/me` (§6.15) |
| `audit.export_requested` | C | `audit.build_export` makes the workbook of the whole filtered log (at most 10,000 entries, masked for the person who asked) into the file the request reserved, which the Audit Log downloads (§6.12); nothing is emailed |
| `export-cleanup` (scheduler, every hour at twenty past) | B | Removes every export file 24 hours after it was made (`vault.remove`, `document.removed`; §6.12) |
| The engine's own events (`workflow.*`) | D | Approvers told when a stage starts (the CEO too when they opened it themself: they decide their own request, 02/11/2026); the requester when decided |
| `workflow.definition_saved` | D | Audit only (the stages before and after) |
| `workflow.definition_created` | D | Audit only (a flow made on screen: its key, module and stages) |
| `workflow.reassigned` | D | The new approver is told; the stage's time limit starts again |

## 8 · Permissions and visibility by role

- `people`: Employees, the 360 and the Organogram, by scope (`all`, `team`, `own`). The Employees
  tab shows to whoever holds Settings view or `people` view over `all`, a custom role included;
  `/auth/me` gives each module's widest scope (`scopes`) so the shell and ⌘K can tell. Without either,
  People opens on Organogram and Attendance (and Leave for a line manager) (TB, 14/11/2026).
- `settings`: every Settings screen; the Audit Log needs scope `all` (and the CEO passes). An entry
  names its record (`record_name`): a login or an employee by the person, a role by its name, a
  partner, a lead, a deal (its number and title) or a proposal (its number) from its own row, since
  their status, health and stage changes record only the field that changed (JBS Praxis, 25/11/2026),
  anything else by the number, name or title its entry recorded, else the id; a value stored as an object or a
  list reads one line a key, never as JSON (TB, 14/11/2026).
- Settings · Users: a login reads Invited from the moment its invitation is requested
  (`auth.link_requested` with purpose `invite`), not only once the worker has minted the link, so the
  list is right as soon as Invite All Pending answers and a second press sends nobody a second link.
- Nobody can save a role change that takes away their own Settings edit over everything
  (`LOCKOUT`); the CEO is exempt. A built-in role keeps its name and cannot be deleted; a role somebody
  holds cannot be deleted either.
- `ess` own: My Documents and the Org Chart.
- Approvals: a request is decided by the people its current stage names who also hold `approve` on its
  module (the CEO decides anywhere); a line manager named by the leave flow therefore needs `people`
  approve, which the Line Manager, Head of Department, Management and Operations & People roles hold.
  My Approvals lists only what the caller can decide.
- Field masks (`shared/rbac/field-mask.js`) apply to every response, export, import preview and AI
  read: salary, bank and personal details per §6.3.
- Capabilities (§6.3) sit on top of a module's grant, never instead of it; who holds each by default
  is README §5.2's table, and Roles & Permissions changes it.
- The roster loader and the deploy step act as the system, never as a person.

## 9 · AI and search

Each module ships a read manifest (`<module>.ai.js`) or `// ai:none <reason>`: employees and
departments (A), import history and the caller's own documents (B, `imports.ai.js` and `ess.ai.js`),
roles and settings (C, reads only: `access.ai.js` lists and opens roles; `settings.ai.js` reads
public holidays, the working week and the organisation profile with `ess` view, and numbering with
`settings` view), my approvals (D), and since PR3 of the Praxis AI Engine the queue counted
(`approvals.summary`, `workflow.ai.js`, `docs/guides/praxis-ai.md` §6.13; `ApprovalSummaryQuery`:
a module and `by` flow, stage, age or module): waiting, past their time, due within a day, the
oldest in days, by flow and age band always, then by stage or module, over the same WHERE as My
Approvals (`workflow.repo.waitingSummary`). `audit` carries `audit.ai.js` (PR3): no read of an
entry, and `audit.summary` for a reader of the whole log alone (`settings` view with scope `all`,
and the CEO; anyone else is told it is not available): entries of a period (the last 30 days unless
the log's filters say) by action, by person, by module or record type, and by day, never an entry's
words (`audit.repo.aiSummary`). `imports.ai.js` carries `imports.summary` (Appendix B PR 8, built
14/11/2026; `settings` view, as Import History; `ImportSummaryQuery`: importer, status, a period started
when asked, `by` importer, status or month): every import by status, the records a committed import
created and updated, the rows it imported and refused, by importer stacked Imported and Refused, by
month (`imports.repo.aiSummary`); `imports.history` names it. `documents` carries `ai:none`: a document is a
file, and what it says about a person is read through that person's own module.

Settings' own forms are Praxis AI cards too (`settings.ai.js`, `docs/guides/praxis-ai.md` §6.11,
decision 33), each the screen's own service function under the Settings grant: Save Organisation
(never the address, picked on the map), Add Holiday and Save Holiday, Save Working Day (one day, the
other six kept, held to `WorkingWeekSave`) and Save Numbering (only what changes, held to
`NumberingSchemeSave`). A role's grants (Save Role) and an approval flow and its steps are `design`
(decision 35): designed with the whole of them in view, never in the chat.

Since PR4 of the Praxis AI Engine, My Approvals has a card (`approvals.decide`, `workflow.ai.js`,
`docs/guides/praxis-ai.md` §6.11): approve, reject or request changes on up to 25 of the requests
waiting on the person, after Confirm It's You (risk approval), with a reason required but to
approve (`ApprovalDecide`); the card names each request by its flow and who it is about
(`workflow.service.cardRecords`); at the press every request must be one the person may read
(`assertCardInstances`), then each goes through `decide()` as the screen's buttons do, one after
another (`decideMany`): a request already decided, not waiting on them, their own, or decided on
its own record (a sanction) is its own line, the last with the record's screen, and the rest still
go. Its grant is `ess` create, as the queue's read is `ess` view: the queue is the person's own;
whether they may decide each request is the service's (the stage names them, `approve` held on the
request's module, never the requester). `ApprovalFlowCreate` is `not_offered`.

Search providers: `organisation.search.js` (employees, departments; A), `imports.search.js` (a batch
by its number or the file; B), `access.search.js` (roles by name or code) and `settings.search.js`
(numbering schemes by document, public holidays by name; C), `users.search.js` (exists), screens and
actions (D), and the gate in §6.7. `audit` carries `search:none`: entries are found on the Audit Log
with its filters, not one by one. `documents` and `ess` carry `search:none`: a document is found from the record it belongs to,
and who may open one is decided per document by the vault, which no single query can express.

## 10 · On screen and mobile

ESS · My Documents (#14) is track B's too; its rows are in `docs/guides/ess.md` §10, which owns the
screen.

### 10.1 Content tiers

| Screen | Open (tier 1) | Behind help (tier 2) | Not on screen (tier 3), lives in |
|---|---|---|---|
| People · Employees | The counts (Headcount, Confirmed, On Probation, Attrition 90 Days) and the work-pattern strip; the staff list: name and job title, staff number, department, line manager, work pattern, status (Active, On Probation while a confirmation is due and not yet made, Suspended, Left, Archived: `status.ts`, the one rule My Profile and Praxis AI's `employees.list` read too), login; Add Employee, Import Staff, search and the department, status and work pattern filters; for `people` edit, a tick on each row and Move To Department on the rows picked (organogram.md §6.1); Headcount by Department; Needs a Decision | Help term on Invited: has a login, not yet signed in | How the roster loads on deploy: §6.1 here. That the people moved report to the department's head: organogram.md §6.1. Attendance Today, which returns to the list with the attendance API (LA, M1) |
| Employee record | Profile, Job, Tax and Pension (for a viewer whose role sees `employee.statutory`, `docs/guides/payroll.md` §13.1 items 41, 44 and 46: Tax ID, Pension PIN, Pension Administrator, NHF Number, Contributes to NHF, State of Residence, each "Not recorded" until set; Rent Relief, the rent declared for each year with Year, Rent Paid, Covers, This Year's Share, Tenant, Landlord, Property, Evidence and Entered, or No Rent Declared; Declare Rent for `people` edit, and Change Rent and Remove Rent on a year), Work Schedule (attendance.md §10, LA), Reporting Line, Login and History as tabs, then Queries and Sanctions for a viewer holding `queries` view (the person's queries and sanctions that viewer may see, `docs/guides/queries.md` §6.1; a row opens its query on Queries & Sanctions); the status, work pattern, manager and since chips; Edit Record, Archive Record (Reason and Last Day, today by default and never later, kept as `left_on`, which Attrition counts; not on the CEO's record, `is_ceo`) or Restore Record (which clears `left_on`), Send Invite, Change Manager; Download Their Data for the CEO alone (toast "Their data downloaded", or why not today; `docs/guides/ess.md` §3 step 8) | Masked fields show Restricted with a help term naming who may see them; a help term on Dotted line; on Rent Relief's title ("The rent the person paid for a tax year. Rent relief takes a share of it off their PAYE.") and on This Year's Share ("The rent paid, shared over the months it covers: the part that falls in this year.") | Field mask rules: §6.3, §8; how payroll uses the numbers and the rent: payroll.md §6.12 |
| Settings · Imports (#93) | History: Reference, Import, File, Who, When, Created, Updated, Problems, Status; Start Import. A batch opens its counts with Download Errors (once previewed), Continue on an unfinished one (Uploaded, Mapped, Previewed: the wizard opens at Map, or Preview) and Revert, both for a reader who may run that importer | Help term on Unchanged | Who may run an import, and the two-pass manager matching: §5, §6.1 |
| Settings · Imports, the wizard | Steps Upload, Map, Map Values (only for an importer with list, person or place columns: each distinct value with its row count, as a select, the people picker or the address search, Leave Empty and Create where it may; Suggest Categories in the Category card for an importer that offers a suggester and a reader with the AI on, filling only values left empty, 25 at a time), Preview (a row waiting on a choice shows its importer's two labels, Keep File and Keep Hub for the expenses workbook, on desktop; the batch is previewed again after each), Commit; Blank Sheet; the drop zone's "Excel or CSV, up to 10 MB" (a workbook's limit in `shared/spreadsheet/parse.js`); on Map, Required (the fields a mapping needs, each marked once a column fills it); a field picked for one column leaves the column that had it, which goes back to Leave Out with the toast "Moved from" and its name, so no field is mapped twice; after a refused Next, one error banner naming the fields still without a column or the server's refusal, until it is put right; counts Rows, To Create, To Update, Unchanged, Problems; the rows with problems and why, rows that will save with something missing (a Line Manager nobody holds) among them; new values to tick; Commit Valid Rows; Commit Import | Help term on Unchanged | That the preview is the commit rolled back: BACKEND_STRUCTURE §9.2 |
| Settings · Organisation (#69) | Company: legal and trading name, RC number, tax ID, address (suggestions as it is typed, §6.13), phone, email, website, currency, time zone; Brand: Logo, White Logo (shown on Deep Green), Icon, each with its picture or an empty mark, Upload Logo, Upload White Logo, Upload Icon and Remove, toasts "Logo updated", "White logo updated", "Icon updated" and "Logo removed" (and the same for the other two); Public Holidays by year, each Declared or Expected; Working Week (day, hours, worked); Edit Profile, New Holiday, Edit Week; Confirm Holiday on an expected one | Help term on the Brand title: "PNG or WebP with a clear background. Signatures, letters and system mail use them at once." | Who reads the working week and holidays: §3; why some are Expected: §4; where each brand file goes: §6.11 |
| Settings · Roles & Permissions | Roles and Matrix; the roles (name, people, modules, record scope); a role's name, Built-In or Custom, people, modules and Home; Access (each module's level with Approve and Export, records), Details (purpose, Home, Sensitive Fields, Capabilities), People (the logins that hold it, 25 a page, opening on Active, the logins the role's count counts, with the chips Active, Invited, Suspended and Left; empty: "Nobody Holds It", or "Nobody Here" with "Try another status." for another chip); the matrix of every role by module with a level meter, its short level and letters; the letter key; Edit Role, Save Role, Create Role, Delete Role, New Role, Next, Back, Keep Editing, Discard Changes; the review: Gains, Loses, Changes and how many people it reaches | ⓘ Role Summary beside the role's name; help terms on Record Scope and on each letter T, O, A, X; Optional on the role's purpose | Grants cache and security events: §7; the lockout rule: §8; how levels map to actions: §6.10 |
| Settings · Documents & Numbering (#76) | Document Types, Numbers Issued, Reset Each Period; each document's next number, prefix, when it starts again, how many issued; a scheme opens prefix, digits, separator, reset, period and the next number it would give, Period ticked once it starts again, each rule's mark as the scheme is filled; Save Numbering | None | How numbers are allocated: BACKEND_STRUCTURE |
| Settings · Appearance (#75) | Dark Theme: the presets (Deep Green, Charcoal, Black, Dark Grey, and Custom while the colours are none of them), Background, Card, Brand Green, Primary Yellow, Undo Changes, Save Palette, Restore Previous when there is one; errors "Use #RRGGBB", "Too light for dark", "Too dark for buttons"; Preview, the hub drawn in the colours and fonts as they are typed; Contrast: Lowest Contrast (the ratio, and the text colour it is), Pairs Checked, Adjusted; Fonts: Heading Font, Body Font, Undo Changes, Save Fonts; Defaults: Theme for Everyone (Follow the Device, Light, Dark), Density for Everyone (Compact, Comfortable), each saved as picked; toasts "Dark palette saved", "Previous palette restored", "Fonts saved", "Default theme saved", "Default density saved"; Confirm It's You before a change when the session needs it | Help terms on the Dark Theme title ("The hub's dark theme, for everyone. The light theme stays MyCity's own."), on Brand Green, Primary Yellow, Contrast and Defaults; a Details row on Contrast listing each adjusted colour, from and to | How the palette is worked out, why a pair is 4.5:1, where it is stored and how it reaches each hub: §6.15 |
| Text Size (account menu, More, ⌘K) | Title "Text Size"; Small, Default, Large, Largest; toast "Text size: Large" | None | That it is kept per device and what it scales: §6.15 |
| Settings · Security | Signed In Now, Two-Step On, Failed Sign-Ins; session minutes, idle lock minutes, password minimum; two-step by role with how many have set it up (a switch busy while its change saves, F26); who is signed in where; the failed sign-ins of the last 7 days with the outcome, as the figure counts; Save Rules, Undo Changes, End Session | Help term naming the floor a rule cannot go below; help on Two-Step by Role | Why `.env` is the floor: §6.4 |
| Settings · Audit Log | Today, This Week, This Month, Sensitive; who, what, record, module, when; Module and Dates filters, search; an entry opens its fields before and after with Open Record; Entries by Module; Export | Restricted values masked with a help term | How `emit()` writes the ledger: BACKEND_STRUCTURE |
| Settings · Approvals | Flows, Open Requests, Overdue, Needs Fixing; the flows (Flow, Stages, Version, Open Requests, Status: Active, Not Used Yet or Needs Fixing); a flow's route and each stage's Approver, Applies When, Time Limit; its Module and Key when made on screen; Needs Fixing names each stage's problem in words; New Flow, a wizard of Flow (Flow Name, Module, Description), Values (Add Value, Value Name, Type, at most 5) and Stages, then Create Flow, toast "Flow created"; Edit Stages, then per stage Move Up, Move Down, Edit, Remove, Add Stage (at most 10 stages), Save Stages; a stage's Stage Name, Approver, Role or Person (active logins only), Applies When, Comparison and value, Time Limit, Hours | Help terms on Applies When, Module and Values | Versioning of open requests, who decides, how a flow made on screen gets its key: §6.5 |
| ⌘K Search | Results grouped Waiting on You (first, when anything waits), Screens, Actions, then each kind of record (Employees, Departments, Open Seats, Users, Roles, Numbering, Holidays, Approval Flows, Imports) | None | The coverage gate: §6.7 |

### 10.2 Phone layout

| Screen | First on a phone | Left off a phone | Main action | Navigation |
|---|---|---|---|---|
| People · Employees | Search, then employee cards (name, title, department, status pill) | Bulk actions (Move To Department: a phone moves people from People · Departments' Add People), column choice | Add Employee in the floating button | More, People |
| Employee record | Profile card, then sections as tabs that scroll sideways; on Tax and Pension the two cards stacked | History detail | Send Invite or Edit, full width in a sheet; Declare Rent in its card, its form a full sheet | Back to the list |
| Settings · Imports (#93) | Import cards: reference, file, status pill | File, Who, Updated, Problems | Start Import in the floating button | More, Settings |
| Settings · Imports, the wizard | One step per sheet, counts as cards | The rows with problems (Download Errors instead) | Commit Import, full width | From Employees or Settings |
| Settings · Organisation (#69) | Company card, the Brand card (the three pictures in a row, each with its upload as a 44 px icon button and Remove under it), then holiday cards by year, then the week | None | New Holiday in the floating button | More, Settings |
| Settings · Roles & Permissions | Role cards; a role opens full screen with its modules as chips grouped by level, and a chip (while editing) opens a sheet with the level, records, Approve and Export | The Matrix view and its switch, the Record Scope column | New Role in the floating button; Edit Role, then Save Role, full width | More, Settings; Back closes the role |
| Settings · Documents & Numbering (#76) | Counts as cards, then document cards: next number, when it starts again | Prefix and Issued columns | A card opens its scheme in a sheet | More, Settings |
| Settings · Appearance (#75) | The Dark Theme card (the preset chips scrolling in their row, the four colours full width, Save Palette at its foot), then the Preview, Contrast (cards two to a row), Fonts and Defaults one under another | The page subtitle | Save Palette, full width at the foot of its card | More, Settings |
| Text Size | A bottom sheet with the four sizes as one segmented row | None | A tap applies it | More's row (the text size button), ⌘K |
| Settings · Security | Counts as cards, the three rules, two-step by role as switches | Method and address of a session, the person and address of a failed sign-in | Save Rules, full width | More, Settings |
| Settings · Audit Log | Entry cards: who, what, when | Export, Entries by Module, the Module column | Filter in a sheet | More, Settings |
| Settings · Approvals | KPI cards two to a row, then flow cards (name, stages, version, open requests, status) | None | New Flow in the floating button, a full sheet in three steps with Next and Create Flow full width; Edit Stages in the flow's full sheet; Save Stages full width | More, Settings |
| ⌘K Search | Full-screen search with grouped results | None | Tap a result | The search bar in More and the top bar |

## 11 · Edge cases

- A sheet row whose line manager is a title held by nobody: the vacant seat with that title, or an
  error on the row, never a guess.
- A row whose Line Manager matches nobody: the person is saved without one and the row is a
  warning. The wizard's preview lists warnings with the errors, so it never says Every Row Is Fine
  over a person left at the top of the tree.
- A VACANT row with a Line Manager: the seat is given that line; the roster gives it only while the
  seat has none.
- A dotted line to someone the same sheet creates: set once every row is written, in the preview
  and the commit alike. Each run reads the dotted manager from the row's own Line Manager cell,
  never from an earlier run, whose ids a preview rolls back.
- A person removed from the sheet: nothing happens; archiving is a person's decision on screen.
- A person edited on screen, then the deploy runs: the screen's version stays.
- Two people with the same name: matched by staff number or email, never by name alone.
- A role removed from a person on screen: the next deploy does not add it back (roles apply only when
  the login is created).
- An approver who leaves: open stages keep their resolved approvers; Operations & People can
  reassign (D). Built 17/10/2026: `POST /workflow/instances/:id/reassign` gives the current stage to one
  login who holds `approve` on the module (never the requester), writes a `reassign` decision with the
  reason (`0450`), starts the time limit again and tells them.
- Two people editing one flow: the second save is refused (409) and they open it again.
- Two people making a flow with the same name at once: the key's lock (`pg_advisory_xact_lock`, the one
  `saveVersion` takes) makes the second see the first, and it is refused as `Name already used`.
- A flow made on screen that no module opens: it stays Not Used Yet and no request ever waits on it;
  it is the developer's to wire (`openInstance` with its key and a context holding every value it
  declares), and an approval that carries a Money value never approves itself on time out.
- A name with no letters or digits ("???"): refused on the name, `Use letters`.
- A security rule set looser than the floor: refused with the floor named. An idle lock longer than
  the session: refused, "Within the session length".
- A role change that would leave the person saving it without Settings: refused (`LOCKOUT`).
- A grant whose actions fit no level (§6.10): it reads Custom and is saved as it was unless a level is
  picked for it.
- Another role chosen, the matrix opened, New Role pressed or the screen left while a role has unsaved
  edits: asked once, Keep Editing or Discard Changes.
- Two public holidays on one date: refused, "Already a holiday".
- An expected holiday the Federal Government moves: open it, change the date, Confirm Holiday. One
  it does not declare at all: Delete Holiday. Attendance and leave count an expected holiday from
  the start, so a move changes the working days of leave already requested over it.
- A numbering scheme that starts again each year or month without the period in the number:
  refused, since numbers would repeat. Choosing Each Year or Each Month ticks Period, and unticking
  it reads "Needed when it resets" on the box. The same goes for a scheme with no prefix and no
  digits ("Add sequence digits") and one with no digits and no period ("Add digits or period"): the
  three rules are the contract's (`NumberingSchemeSave`), so the form says so as it is filled, and
  the service keeps them for any other caller (TB, 21/10/2026, fault #3).
- Ending your own session from Settings · Security: refused; Sign Out does that.
- A role made to require two-step while one of its people is signed in: their session carries on;
  the next sign-in asks them to set it up.
- A search provider that throws: its group is left out and logged; the rest answer.
- A document asked for twice: two requests, two Missing rows. People cancel the one they do not want.
- An upload answering a request somebody already answered: refused, naming the document that arrived.
- A locked document (signed, sent, filed): it can never be replaced; a new version is refused.
- A file whose scan has not finished: reading it waits rather than serving an unchecked file.
- An image from outside too large or too damaged to process: refused at the door where a person sent
  it, else `refused` after its scan (a mail keeps it on the message), never served and never scanned
  again (BACKEND_STRUCTURE §5.2).
- A sheet whose first row is the header: the header row is 0, which `0100` already allows.
- A brand file that is not PNG or WebP (a JPEG has no clear background, an SVG may carry script): refused
  with the types it takes. A very large one is fitted within 2000 px.

## 12 · Donor code

| From | File | Change on the way in |
|---|---|---|
| praxis-ls | `src/modules/security/{permission,scope,capability,field_visibility}` | Roles and grants editing (C); no tenant |
| praxis-ls | `src/modules/notification/` pattern of a self-scoped module | Already followed by `notifications` |
| pixie-girl-hub | `src/workflows/` | Already ported into `shared/workflow`; D adds the routes and designer |
| REUSE_MAP | the import engine and the staff importer rows | Already ported into `shared/import`; B adds the API, wizard and importer |

## 13 · Open questions

- Attendance Today on the register, and the attendance and location modal a row used to open:
  closed 19/10/2026. A person's day opens on People · Attendance, and their setup (pattern, office,
  home, week and Set Schedule) is the employee record's Work Schedule tab, after Job (attendance.md §6.13, §10);
  the INTERIM `EmployeeDetails.tsx` is deleted.
- The leave flow's day threshold for the second stage: Operations & People decide on screen; the
  seed sets 5 days until they do.
- Home's Waiting on You card: D provides the count (`GET /workflow/mine/count`, built); Home wires it
  when its API lands (TB, M1).
- The sign-in screen's drawings or licensed photographs: TB (`identity.md` §13).

## 14 · Change log

- 09/12/2026 · JP · §10.1, the wizard on screen: a row waiting on a choice shows its two labels as buttons on Preview (desktop; a phone keeps Download Errors), each kept with `PUT /imports/:id/choices` and followed by a fresh preview; Map Values takes an importer's suggester (`ValueSuggester` in `ImportValues.tsx`), shown as Suggest Categories for the expenses workbook (`expenses.md` §10).
- 09/12/2026 · JP · Choices on a row (§5): an importer may refuse a row until the person picks one of two answers on it (`choice: true`, `choice_labels`), kept with `PUT /imports/:id/choices` on the batch's options and read as `ctx.choiceOf(row_number)`; the batch is previewed again. First used by the Expenses Workbook importer's Keep File and Keep Hub (`expenses.md` §6.9 rule 7).
- 07/12/2026 · JP · System Health faults of 03/12 to 07/12/2026, with JBS Praxis's answers. The vault: an image from outside over the pipeline's 50 megapixels (unchanged) is refused at the door from its header (`images.assertWithinLimit`, 413), or kept on its mail as `refused` (`vault.store`'s `keep_refused`); one refused by the pipeline after a clean scan (too large, damaged) becomes `refused` (`0520`, the contract's `DocumentScanStatus`) instead of failing its `media-scan` job ten times and staying "still being checked"; nothing serves or reads a refused file (`DOCUMENT_REFUSED`, 410), its job settles and `document.scanned` carries `refused`. Files already left pending are scanned once more by `scripts/ops/recheck-scans.js`. The pool opens every connection with `jit=off` (`config/db.js`): PostgreSQL compiled the Document Centre's list for seconds before running it in milliseconds (`document-centre.md` §6.3). §11. Test: `worker.test.js`.
- 07/12/2026 · JP · Upload limits (JBS Praxis: "most proposals are way higher" than 25 MB). Staff `document` (was 15 MB) and `attachment` (was 25 MB) uploads take 50 MB, and `UPLOAD_HARD_CAP` is 50 MB; the proxy's `client_max_body_size` is 60 MB (`ops/nginx/mycity.conf`, `PROXY_BODY_CAP`; a release does not install it, `docs/runbooks/proxy.md` §3). `middleware/upload.js` now lets multer stop reading at the purpose's own cap, and a route may narrow its purpose with `cap` (never widen): the Upload Documents page keeps 15 MB (`ONBOARDING_FILE_CAP`) and a mail attachment 25 MB (`MAIL_ATTACHMENT_CAP`). What a stranger sends stays within `SCANNED_UPLOAD_CAP` (25 MB, what clamd reads): the Apply form's CV (10 MB), an assessment's file answer (25 MB) and the Upload Documents page are unchanged. `UploadField` takes 50 MB unless set; the Composer, the photo fields, the check-in evidence field and the public assessment name their own limits. `tests/unit/upload-limits.test.js` holds nginx, the hard cap and the stranger caps together (BACKEND_STRUCTURE §5.2).

- 25/11/2026 · JP · QA BG-043, BG-044, BG-045 (audit F58a to F58c; JBS Praxis decisions and research of 25/11/2026). §6.16: a start before the 18th birthday is refused on Start Date ("Under 18 at start"; Child's Rights Act 2003 s.28(1)(b) and s.277, Lagos Child's Right Law Cap. C7 s.25(1)(b) and s.261); a pension PIN is "PEN" then digits with no length (PenCom's 2019 RSA Registration Guidelines §5.3.13); the Tax ID keeps letters, digits and hyphens since the Nigeria Tax Administration Act 2025 prescribes no format; Gross Monthly below the Minimum Wage in force is warned of on Add Employee and Edit Record (`GET /employees/minimum-wage`) and on the payroll run (`BELOW_MINIMUM_WAGE`). Tests: `tests/integration/organisation.test.js`, `tests/integration/payroll-run.test.js`, `app/src/features/people/EmployeeForm.test.tsx`.
- 25/11/2026 · JP · QA Low items BG-062 and BG-063 (audit F69, F75b; `docs/qa-audit/LOW-ITEMS-PLAN.md`). §8: the Audit Log names a partner, a lead, a deal and a proposal from its own row (`audit.repo.js` `RECORD_NAME`), so a deal's health change reads "Partner deal · DEAL-0007 Festival Sponsorship", never the id's first eight characters. §10: a role's People tab opens on its active logins, the ones its count counts, with Invited, Suspended and Left behind the status chips, so the count and the list agree. `shared/search/provider.js` gains `names(c, ids)`, a record's reference and title in its search result's words, which Home's approval alerts read (`docs/guides/home.md` §6 Alerts).
- 25/11/2026 · JP · QA BG-058, BG-060, BG-046, BG-047, BG-042 (JBS Praxis decisions, 25/11/2026). One employment status rule: People · Employees, ESS · My Profile (`docs/guides/ess.md` §10) and Praxis AI's `employees.list` read Active, On Probation, Suspended, Left or Archived from the record's status and two probation dates (`status.ts` on screen; `organisation.service.employmentStatusOf` beside each row the read gives the assistant, `employment_status`; §10.1, `docs/guides/organogram.md` §9). History and Record History word every event, reminders included, and date it in Lagos time (§6.16). The build account's department is made with the code IMP and retired at handover (§6.1, `docs/runbooks/first-accounts.md`). Tests: `src/modules/organisation/organisation.test.js`, `tests/integration/assistant.test.js`, `tests/integration/identity.test.js`, `app/src/features/people/Employee360.test.tsx`.
- 25/11/2026 · JP · QA BG-049. §6.7: search is warmed at boot before the API listens (`shared/search/warm.js`; the User Guide's chapters indexed, a connection opened, pg_trgm looked up and loaded), bounded at 10 seconds and logged, never stopping a boot. Tests: `tests/unit/foundation/search-warm.test.js`, `tests/integration/server-boot.test.js`.
- 24/11/2026 · JP · QA BG-004, BG-005, BG-013 (JBS Praxis decisions). §6.1: Obianuju Nwoye replaces Cynthia Osasere Osakunih, who has left, as Operations & People Lead in `seeds/staff/staff-list.xlsx` (S/N 6, now 00038) and `roles.json` (`obianuju@mycityapp.io`); the loader matches her staging record by number and email and leaves Cynthia's as it is (`tests/integration/organisation.test.js`, `staff-nomenclature.test.js`). §6.5, §6.6: a line manager who has left is passed over to the next active manager above, or the CEO (`migrations/1161`, `organogram.md` §6; `tests/integration/workflow.test.js`). Every form in a modal, side panel or sheet, wizards included, now asks Keep Editing or Discard Changes before Esc, the scrim, the close button or a drag loses its entries: `useContractForm` reports its own changes (FRONTEND_GUIDE §8.4; `packages/ui/src/form/useContractForm.test.tsx`).
- 24/11/2026 · JP · Add Employee and Edit Record: a line or dotted manager who is the person themselves (`REPORTS_TO_SELF`) is refused on the field as before and never recorded on System Health, as on the organogram (`organogram.md` §5; faults #3 and #4 of the 23/11 staging brief).
- 17/11/2026 · JP · The leave flow (`leave.approval`, §6.5) is unchanged: a leave request may now name a relief officer and carry a handover note, read by its approvers where they decide on People · Leave (`docs/guides/ess.md` §6, §8). `workflow.service` exports `mayRead`, the approval's own reader check, which the handover note's vault rule reuses. No foundation screen changed.
- 17/11/2026 · TB · For the Document Centre's PR 2 (`document-centre.md` §6.5, §6.7, §6.8): the vault gains `setDetails` (a file's title and expiry, beside `setTitle`); the Word writer (`shared/documents/docx.js`) gains a header with a picture and a rule, and a footer, and may leave its title out; `documents.generate` takes `blank: true` (the letterhead prints no date); `services/media/pdf-text.js` takes its page and character limits, its time and memory, and answers done, empty or failed with `detail`, the CV's limits unchanged.

- 16/11/2026 · TB · §9: the Document Centre's Library lists what is filed on an employee's record (a document, an identification, a certificate: `documents.library.js`; rent evidence: `organisation.library.js`; `document-centre.md` §6.2), each for the readers `vault.canRead` already lets open it. `vault.hasAccess()` says whether an entity type has a read rule of its own, and `shared/documents/library.js` is the library's registry. The `documents` module's empty `documents.search.js` is deleted: ⌘K finds documents through the library (`library.search.js`). Nothing on a People or Self-Service screen changed.
- 14/11/2026 · JP · §9: `imports.summary`, Import History in figures for Praxis AI's Overview (`praxis-ai.md` Appendix B PR 8). Nothing on screen changes.
- 14/11/2026 · JP · §6.12: Praxis AI's Download PDF joins the list (`praxis-ai.md` §6.19 item 8): a PDF reserved with `exports.reserve` and drawn in the worker, since its figures are the asker's at the build, not at the press.
- 13/11/2026 · JP · `organisation.ai.js` declares `seats.summary` beside `employees.summary` (`SeatSummaryQuery`; `organisation.repo.aiSeats`, `organisation.service.aiSeats`): the structure's roles open and filled by department, the people reporting to an open role and the departments with an acting head, for Praxis AI's Overview (`praxis-ai.md` Appendix B PR 7; `organogram.md` §9). Nothing on screen changes.
- 13/11/2026 · TB · Upload purpose `ai_attachment` (`documents.js` `UploadPurpose`, 10 MB in `body-limits.js`, the AI client's `FILE_MAX_BYTES`; PDF, JPEG, PNG, WebP and HEIC in `mime-policy.js`, a HEIF photo sniffing as HEIC; never Word or a sheet) for a document attached to a question on Praxis AI (`docs/guides/praxis-ai.md` §6.18). The file stays a staged upload until the card the person presses claims it.
- 12/11/2026 · JP · People · Employees for M6 PR 11 (`docs/guides/payroll.md` §13.1 items 41, 44 and 46): Add Employee and Edit Record gain a Tax and Pension step after Pay and Bank (Tax ID, Pension PIN, Pension Administrator, NHF Number, Contributes to NHF, State of Residence; letters, digits and a dash for the numbers), left out for a role that hides `employee.statutory`, as every hidden field is (§6.16); the record gains a Tax and Pension tab after Job for a viewer who sees them, with the person's rent declared for each tax year (Declare Rent: the rent, the months it covers, the legal tenant, the landlord with a mobile number, Tax ID or NIN, the property's address picked as F27 asks, and the evidence through the upload engine; this year or next); the staff importer takes the same six columns, masked as the record. Contract: `nhf_contributes` and `state_of_residence` on `EmployeeCreate`, `EmployeeUpdate`, `Employee360` and `EmployeeImportRow`, `NigerianState`, the `RentDeclaration` schemas; migration `6050` (`employee.nhf_contributes`, `employee.state_of_residence`, `employee_rent_declaration`, owned here in `employee.rent.js`). The rent routes refuse a role that hides `employee.statutory` (403 `FIELD_RESTRICTED`) unless the record is the reader's own. Nothing else changes for an existing caller.
- 12/11/2026 · GE · Documents, found filming the M5 videos (`offers.md` §3 step 6, §14): `documents.verifiedIn(client, actor, documentId, employeeId)`, the Verify Document mark and its `document.verified` event inside the caller's transaction, used by People's own Verify Document and by Onboarding when it verifies a hire's item or passes a guarantor, so a file checked on the case never reads Awaiting Check on the person's Documents tab; `vault.setTitle` names a file stored before anyone said what it is (a hire's upload, titled by its requirement). No route or screen changed.

- 12/11/2026 · AJ · The employee record's Documents tab (the audit of M5's #122, `offers.md` §14): a document opens beside the list on a wide desktop and in a sheet on a phone (`ListDetail`, F31), no longer in a centred dialog; Upload Document's What Is It is `useContractForm` with the upload's own `EmployeeDocumentUpload` (gate 12). `EmployeeDocuments.test.tsx` added; the Employee 360 test follows the side-by-side record.

- 12/11/2026 · AJ · The employee record's Documents tab, for M5 (`offers.md` §2; a new hire's onboarding uploads land on their record): `app/src/features/people/EmployeeDocuments.tsx` on the `documents` module's routes as built in track B (`GET /employees/:id/documents` and `/summary`, `POST /employees/:id/documents` and `/document-requests`, `POST /documents/:id/verify`): the counts strip, the list, a row opening View File and Download, and with `people` edit Verify Document, Request Document and Upload Document. No backend change; the mock gains the same routes (`app/src/api/mock/modules/ess.ts`).

- 11/11/2026 · AJ · The organisation module gains `setBvnIn` and `hasBvn` (service and repo) for M5's Upload Documents page (§6.1, `offers.md` §3 step 6): the hire's BVN on `employee.bvn` (migration `5040`), its audit saying only that it was entered. Nothing else changes for an existing caller.
- 11/11/2026 · TB · `GET /exports/:id` also answers for a generated document that is not an export when the vault lets the caller read it, so a Download button can wait on a PDF kept for good while the worker renders it (Download Certificate, `knowledge.md` §6.9). An export stays its asker's alone.
- 11/11/2026 · TB · Settings · Documents & Numbering lists M10's three schemes, SOP (`SOP-0001`), Training Course (`TRN-0001`) and Training Certificate (`CERT-2026-0001`, by year), seeded in `10490`; the contract's `DOC_TYPES` and the screen's labels name them (`docs/guides/knowledge.md` §4).
- 11/11/2026 · JP · `GET /employees` takes `exclude_self` (§5): `true` leaves the caller out of the page, in SQL, so Raise a Query never offers the raiser (`queries.md` §6.2, fault #9 of the 11/11 staging brief).
- 10/11/2026 · JP · `shared/db/effective-dated` gains `replace` (a change for a day that already has a version joins it, updated in place, rather than being refused) and `addVersionSet` (a version made of several rows that start and end together: a PAYE table, a person's pay split), for M6 PR 5's Configurations (`docs/guides/payroll.md` §4.2, §13.2 item 26). The employee record gains the four tax and pension numbers the `employee.statutory` mask already named, written through the organisation service. Nothing else changes for an existing caller.
- 07/11/2026 · LA · Map Values on the import engine (§5, §10.1; M7 PR 4, `partnerships.md` §6.13): the step,
  `GET` and `PUT /imports/:id/values`, the choices kept on the batch's mapping and its profile, a
  reference's `missing: "leave"`, a write's `notes`, and `ImportStats.notes` (what an importer reading a
  whole workbook noted) in the contract. The Partnership Tracker and Partnership Returns importers use it.

- 06/11/2026 · GE · The organisation service gains `fillSeat(client, seatId, employeeId, actor)` and the read
  `findSeatById`, for Recruitment's hire (`recruitment.md` §6.1, `organogram.md` §6): a vacant seat is marked
  filled by the new employee, who takes its department and line, and its reports and open roles report to them;
  `org_seat.filled` refreshes team scope as `org_seat.updated` does.
- 06/11/2026 · JP · M7 PR 2 adds two small things to the shared layer, for Partnerships · Categories (`docs/guides/partnerships.md` §6.3, §6.8): `shared/spreadsheet` reads a workbook's dropdowns (`readDropdowns`: each column's header and the values its list validation offers), and `shared/documents/markdown` keeps a table when asked (`htmlToMarkdown(html, { tables: true })`); every other caller flattens a table as before.
- 04/11/2026 · GE · Documents & Numbering (#76) gains Application (`application`, APP-0001, never reset,
  seeded by `4199`): the reference a candidate is given when they apply (`recruitment.md` §6.2).
  `DOC_TYPES` in the contract, the screen's labels and the demo build carry it.
- 05/11/2026 · AJ · `shared/documents/vault.claim()` (M8 Expenses PR 3, `expenses.md` §5): a file staged through `POST /documents` (`staged_upload`, readable by its uploader alone) is bound to the record that names it, taking that record's doc type, entity and subject in the record's transaction, so the record's own read rule decides who opens it; only its uploader claims it, once, and a record naming its own file again is answered as it is. Emits `document.claimed`. First claimed as an expense's invoice and a disbursement's receipt.
- 05/11/2026 · JP · Settings · Documents & Numbering lists M7's document types as `docs/guides/partnerships.md` §4.3 settles them: Partner (PAR), Lead (LED), Deal (DEAL, yearly), Proposal (PRO) and Agreement (AGR, yearly) in place of the MOU, which is an agreement now (`schemes.js`, the contract's `DOC_TYPES`, seed `7190`). The screen is unchanged; it reads the types from the code. With 28 types the list runs to a second page, so Praxis AI's Save Numbering card now reads the scheme it changes by its type (`settings.service.numberingScheme`), not from the list's first page, where Task no longer is.
- 03/11/2026 · JP · People's records are Praxis AI cards (`organisation.ai.js` with
  `organisation.cards.js`; `organogram.md` §9; `praxis-ai.md` decisions 33 and 36): Add Employee
  and Save Record with the work record alone (personal details, bank and pay never on a card),
  Save Line, Add Department and Save Department (the grant over everyone), Add Role and Save Role,
  each through this module's own function in its own transaction, under the controller's rules.
  `EmployeeUpdate`, `EmployeeReportingUpdate`, `DepartmentUpdate` and `OrgSeatUpdate` share their
  fields with the cards' schemas (`EmployeeChange`, `EmployeeReportingChange`, `DepartmentChange`,
  `OrgSeatChange`; `WORK_RECORD`). No screen changed.
- 03/11/2026 · JP · Settings' forms in the chat (`praxis-ai.md` decisions 33 and 35): Save Organisation, Add and Save Holiday, Save Working Day and Save Numbering as Praxis AI cards (`settings.ai.js`, `settings.service.holiday`); Save Role, New Approval Flow and Edit Approval Steps are `design`, never in the chat (§9). No screen changed.
- 03/11/2026 · JP · My Approvals' card (`approvals.decide`) asks what it needs before it is drawn (`praxis-ai.md` decision 34): which requests (those waiting on the person, as a card names them, `workflow.service.cardChoices`; matched by their words, `instanceIdOf`), the decision, and the reason unless it is an approval. No Approvals screen changed.
- 03/11/2026 · JP · Decision 33's words on three foundation modules (`praxis-ai.md` §1.5): an import is `file` (`imports.ai.js`), the documents module opted out as `file`, the security policy is `secret` (`settings.ai.js`); the other Settings forms are on the list of forms to bring into the chat (`scripts/check/ai-forms-gaps.json`). No behaviour changed.
- 01/11/2026 · JP · Praxis AI Engine PR5 (`praxis-ai.md` §6.15, §6.17): `approvals.mine` and `approvals.decide` carry matrix probes (a report's request waiting on the asker who holds approve, an outsider's never, a card naming it refused unless the asker reads every request); `ApprovalDecide` says At most 25 on a card; `imports.ai.js` and `organisation.ai.js` account for their Create schemas in `not_offered` (an import starts on Settings, Imports with its preview in view; Add Employee carries restricted fields, a department and a seat are set with the structure in view), as gate 23 asks of every module.
- 01/11/2026 · JP · Praxis AI Engine PR4 (`docs/guides/praxis-ai.md` §6.11): My Approvals' card `approvals.decide` in `workflow.ai.js` (the requests waiting on the person decided from the chat through `decide()`, one after another, after Confirm It's You; `workflow.service.cardRecords`, `assertCardInstances`, `decideMany`); §9. Nothing on the Approvals screens changes.

- 01/11/2026 · JP · §9: `approvals.summary` (D) and `audit.summary` (C), the requests waiting on a person and the Audit Log counted for the assistant; `audit` drops its `ai:none` for a manifest with the summary alone (Praxis AI Engine PR3, `docs/guides/praxis-ai.md` §6.13). Nothing on screen changes.
- 28/10/2026 · JP · §6.18, a select's server list loads as it scrolls (JBS Praxis, from Goals' Function select, fed by People · Departments, which stopped at 25): every select filled from a server list reads it 25 at a time (`useInfinite`, `paging`) and loads the next page as its menu nears its end, on both shells; it looks as before. In the folders this guide maps: People · Employees' Department filter, Departments' Open Role (Set Head) and the reporting form's Open Role. FRONTEND_FOUNDATION F32.
- 27/10/2026 · JP · Nothing in this guide changed. In the `organisation` module it maps, the reporting tree's read carries each node's department and the Head marks (`OrgNode.heads`, `repo.departmentHeads`), and Download PDF's cards carry them too (`docs/guides/organogram.md` §6).
- 27/10/2026 · JP · §6.1: the deploy loader gives the departments, their codes and heads only to a database that has never had MyCity's names, and then leaves them to People · Departments (#103, `docs/guides/organogram.md` §6.1, JBS Praxis 27/10/2026), even when `nomenclature.json` changes; it finds a department renamed on screen by MyCity's code, the roster never makes its old name again, and each deploy gives every department head their Head of Department role. §10: People · Employees gains Move To Department on the rows picked (desktop).
- 27/10/2026 · JP · Documents & Numbering (#76) gains Organisational Goal (`organisational_goal`, ORG-2026-01, starting again each plan year, seeded by `2291`): a goal's ID is the system's now (`performance.md` §6.1). `DOC_TYPES` in the contract and the screen's labels carry it.
- 27/10/2026 · JP · From the 27/10 staging faults brief (fault #2, `IMPORT_MAPPING_INVALID: mapping` at `PUT /api/v1/imports/:id/mapping`, three times in twelve minutes): the Map step let one field be picked for two columns, which only the server refused. A field now feeds one column: picked for another, it leaves the first, which reads Leave Out, and a toast names it (*Moved from Staff Name*). The server's own check stays for a mapping it is sent any other way (the import script). §10 updated.
- 26/10/2026 · JP · Where it waits, inside a tab (notifications.md §6): a switch's and a row of chips' options take `unread` and `urgent` (`ChoiceOption`, drawn as the tab strip's yellow count, red while urgent, apart from an option's own count), and so do Kanban's columns, whose cards are marked as a list's rows are; the app's `useViewNews`, `withNews` and `useOpenWhereNews` (`features/notifications/marks.tsx`) give each screen its share and open it where the news is; `GET /notifications/views` and `shared/notifications/views.js` place each record by its module (`<module>.views.js`). People · Leave, Settings · Users and Settings · Integrations use them.
- 26/10/2026 · JP · QA DEF-02 and DEF-12, §6.7 and the shell: a capped search group may end with `more` rows (Attendance Days end with All Days of each person listed, `attendance_days`), declared in the provider's `types` for the coverage gate; the shell's update, install and notifications offers show on Home only (`offersScreen`, FRONTEND_GUIDE's PWA section).
- 26/10/2026 · JP · QA DEF-04 finished, the shared `DateRangeField` (Settings · Audit Log's Dates, People · Attendance's export Period): each end shows a small **From** or **To** label above its box and says its own problem under it, tied to that end alone (`aria-describedby`, `aria-invalid`): a half-typed From marks From once the person pauses or leaves it, a To before From marks To at once, and the other end stays unmarked. The Field's message about the period is shown by the range in place of the Field's own line (`useFieldError`): under the end still empty when only one is, else once under both, tied to both; a problem the form marks on Save is said under its end though the person never left it. `useFieldControl` takes `part` for one end of a field: only its own mark and messages.
- 26/10/2026 · JP · QA DEF-01 finished, F14 on the server: the delivery plan has one reader and one rule (`packages/contract/plan.js`), which the app's build reads the docs with (`packages/ui/vite.shared.js`), the app opens screens by (`packages/ui/src/lib/plan.ts`, `app/src/lib/plan.ts`) and the API decides by (`src/shared/delivery-plan.js`), from the plan the app was built with (`app/dist/delivery-plan.json`, which a release carries; the docs where there is no build). My Approvals and Need You (`/workflow/mine` and its count) and ⌘K (record groups, screens, actions) leave out what would only open Coming Soon on the server, so their pages of 25 count only what opens. By APP_ENV: production by API, UI and Mobile, staging and development by API, a test everything unless it sets a plan (`use`).
- 26/10/2026 · JP · From the QA bug register (Milestone 2): the form system's `reset()` drops a pause check still waiting from the last key, so a field emptied after a quick save (a task comment) is never marked Required (DEF-06).
- 26/10/2026 · JP · QA DEF-03, DEF-04 and DEF-07, the shared form fields: a limit no schema worded reads by what it limits (`shortMessage`): a number At most or At least its bound, a list Too many, a date Too late, never Too long on a number (a latitude of 91 read so). `MoneyField` keeps a minus typed or pasted ("-100", "₦-100", "(100)") and reads Not below zero, never dropping it; zero is an amount; a second point or a comma out of place reads Check the amount and a third decimal Two decimals at most, never cut. `DateRangeField` gives each end its own id (the Field's label points at From) and names the ends and their calendar buttons From and To (Pick From Date, Pick To Date), where both were the Field's label twice under one id.

- 26/10/2026 · JP · QA OBS-03, the Import wizard's Map step: **Required** lists the fields a mapping needs, each marked once a column fills it, and Next with one still unfilled stays on Map with an error banner naming them (*Choose a column for Designation and Department*; past four, *Choose columns for 5 required fields*), focus on it, sending nothing, until each has a column. The server's refusal of a mapping (`IMPORT_MAPPING_INVALID`, every problem in `fields.mapping`; a field mapped twice) shows in the same banner and clears when the mapping changes, so a mapping problem is no longer an error toast after the window moved on. §10 updated.
- 26/10/2026 · JP · From the User Guide audit's screen defects: Settings · Organisation's Remove asks first and Delete Holiday shows only with `settings` delete; Imports offers Download Errors only once an import was previewed, Continue on an unfinished import (decision of 26/10/2026: the wizard opens at its step) and Revert only to a reader who may run that importer, the wizard waits for the importers before it opens and Next on Upload says *Upload a sheet first*, and refusals are error toasts; Security's Two-Step switches hand back their work (Switch is busy until it settles, F26) and Failed Sign-Ins lists the last 7 days as its figure counts; Audit Log offers Export only with `settings` export and says No Access, with no Retry, to a narrower scope; Numbering's and Security's other failures are error toasts. The audit's Map step (Next with no spinner) does not hold: Next hands back its async check, so it is busy and refuses a second press (press.ts). §10 updated.
- 26/10/2026 · JP · §6.7: a search provider's `prepare`, run before ⌘K's transaction, for the User Guide's search by meaning (`user-guide.md` §6.8).
- 26/10/2026 · JP · QA DEF-02 and DEF-01, §6.7: Employees lead the record groups (`lead`); Attendance Days and Attendance Exceptions read as the person, the status or exception and the full date, three at most, newest first (`cap`), the mock's search the same; ⌘K leaves out whatever would open Coming Soon in that build (a screen, an action, a record, a Home card counting a module not open; `useOpens`, `SearchHit.module`).

- 25/10/2026 · JP · §6.17 written: a record opens in a sheet on a phone, never below its list (FRONTEND_FOUNDATION F31, `ListDetail`, gate 11). People · Leave moved onto it, with ESS · My Payslips (`docs/guides/ess.md`) and the M3 to M6 screens that paired a list with a record (Payroll · Payslips, Partnerships · Proposals, Queries and Letter Templates, Recruitment · Candidates, Interviews, Offers and Onboarding, Expenses · My Requests, Approvals and Requisitions).
- 25/10/2026 · JP · §6.1 and §6.16, the bulk audit: roles by exact title only and logins only for people the roster brought; names once per version of `nomenclature.json` (`department.names_applied`); the counter reserved before a load and numeric Staff IDs padded; a roster person never renumbered and a same-name row with no Staff ID held back; unreadable optional cells left out with a note; departments made only from `nomenclature.json`, found punctuation aside; closed seats kept closed and seats matched by department; birthdays by email; two-pass column mapping, tidied names, phone, year and choice spellings; revert puts lines and emptied fields back, refuses a person now in use and a seat changed since; the Imports screen's Changes view, labelled problems, header-row choice and masked rows. What is left is named in §6.16.
- 25/10/2026 · JP · §10: the Imports drop zone takes and says 10 MB, the server's limit for a
  workbook, where it said 25.
- 25/10/2026 · JP · §6.16: Edit asks for a worksite when it moves someone to On Site or Hybrid, and
  its toast names the person as saved.
- 25/10/2026 · JP · §6.16 written: the employee creation audit's rules (fields checked as they are filled, every refusal on its field, EmployeeAdd with the worksite, hidden fields refused, Edit clearing, the staff-number counter by the scheme's shape), from JBS Praxis's audit and decisions of 25/10/2026.
- 22/10/2026 · GE · §6.7: an address that opens a form may fill it with the contract's prefill fields (`useAddressPrefill`); People · Employees' Add Employee and ESS · My Leave's Request Leave read them for Praxis AI's screen buttons (`praxis-ai.md` §6.4).
- 22/10/2026 · TB · Performance PR 3: upload purpose `performance_evidence` (`documents.js` `UploadPurpose`, 15 MB in `body-limits.js`, PDF, images and Office files in `mime-policy.js`) for a check-in line's evidence file (`docs/guides/performance.md` §6.14). A route whose multipart body is strict accepts the `purpose` field the upload engine sends beside the file, as `EssDocumentUpload` does.
- 22/10/2026 · TB · Search (§6.7): a record provider may name `available(client)`, asked before its query; false leaves its group out for everyone. Home Locations uses it while the Attendance policy's Home Location is off (`attendance.md` §1.3).
- 21/10/2026 · TB · Settings · Appearance (#75) built (§6.15, §2, §5, §7, §10): the hub's dark palette from four colours derived by the contract's maths with every pair at AA, presets with the samples file, a live preview, contrast, two fonts from a vetted list, the theme and density everyone starts on; `/auth/me` carries it, `app/public/boot.js` paints it before first paint; each person's Text Size from the account menu, More and ⌘K.

- 21/10/2026 · TB · From the 21/10 System Health brief. Documents & Numbering (#76, fault #3): a scheme's three rules are the contract's, so the form marks them as it is filled, and Each Year or Each Month ticks Period (§10, §11; "Add digits or a period" is now "Add digits or period", four words). Request Leave, shared by My Leave and People · Leave (faults #1 and #2): the types show what is left of the First Day's year and New Year is marked as typed (`ess.md` §6, §10). The API records a refused form under the rule that refused it, at the route as declared (`system-health.md` §6).
- 21/10/2026 · AJ · Settings · Documents & Numbering names the Project and Task schemes (M2 My Workspace; `settings.service.js`, `schemas/settings.js`).
- 21/10/2026 · TB · §6.14 and Settings · Integrations (`docs/guides/integrations.md` §1.3, §6.15, §6.16): system mail can be paused on the System Sender (only invitations, password resets and the test email go out; notices are pushed instead), and an address the mail server refuses for good is not retried but listed as Refused Addresses. The screen's change is on the Integrations tab only.

- 21/10/2026 · TB · §10, §13: the employee record's Attendance tab becomes Work Schedule, after Job (attendance's PR 3, `attendance.md` §6.13): Work Setup and the person's week, each weekday Working or Off with its hours and place, and Set Schedule for anyone (`people` edit, never their own).
- 20/10/2026 · TB · §6.7: ⌘K gains Refresh Screen and Reload App, run in the app (F28), so the
  refresh and the reload have a path without the pull or the hold. The employee record names its
  place on the trail with the person's name (`useTrailTitle`, F29).
- 20/10/2026 · TB · AI Control is its own module under System (`docs/guides/ai-control.md`), beside
  Praxis AI, with its own `ai_control` key. Settings · Integrations opens a connection named in the
  address (`?id=` its code), for AI Control · Models' Open Connection, and each AI connection links to
  AI Control.
- 20/10/2026 · TB · Settings · Attendance Policy (#73) left the shell (`catalogue.ts`, `coming-soon.ts`, `features/settings/index.tsx`); Knowledge Hub · Policies is shown only to holders of `policies.manage` (`shell/access.ts`, as `src/shared/search/screens.js`); the shell mounts the acknowledge sheet beside the clock prompts (`docs/guides/policies.md` §6.7).
- 20/10/2026 · TB · Settings · Integrations gains the AI providers (Groq, OpenAI, Anthropic,
  DeepSeek beside Gemini) with their model lists, Exchange Rates, and a Free or Paid plan on every
  connection (`docs/guides/integrations.md` §1.2). Geoapify is Free: today's daily limit reached
  answers `MAPS_BUSY` (§5, §6.13). Settings · Faults picks through the list's selection bar
  (`docs/guides/system-health.md`).

- 20/10/2026 · TB · Settings' Status, Performance and Faults follow `system_health`, not
  `settings`, in the shell (`app/src/shell/access.ts`) and ⌘K (`src/shared/search/screens.js`):
  Operations & People no longer see them, and a holder of System Health without Settings reaches
  Settings with those three tabs only. A route in `src/shared/route-map.js` may name the
  `permission` a viewer must hold when its screen sits in another module's tabs; `moduleOf()`
  answers it. The mock's full-access accounts gain `system_health` so the screen gates crawl the
  three tabs (`docs/guides/system-health.md` §8).

- 19/10/2026 · TB · §6.13: a field assignment's sites and a client visit's site show the same map as a worksite's form (`app/src/features/attendance/SiteMap.tsx`), without the address lookup.
- 19/10/2026 · TB · Map tiles and a worksite's address (F21, §5, §6.13; decided 19/10/2026): `GET /maps/tiles/:z/:x/:y.png` (signed in, fetched by the map with the session through `MapView`'s new `loadTile`) and `GET /maps/reverse` (`people` create or edit, a worksite's centre only; homes and punches are never sent). People · Worksites shows the fence on a map in the form and the worksite's details, tapping the map moves the centre, and typed coordinates fill an empty address.
- 19/10/2026 · TB · The address search (F21, §5, §6.13): `GET /maps/search` in a new `maps` module over `services/maps/geoapify.service.js` (`GEOAPIFY_API_KEY`), and `AddressField` in `packages/ui`, now on every address a person types: People · Worksites, field sites, work location requests, homes, My Profile, Settings · Organisation (§10.1) and a vacancy's location. On a worksite, a field site and a client visit the place picked fills Latitude and Longitude. Map tiles and the reverse lookup stay open.
- 19/10/2026 · TB · Exports download on the device that pressed, never by email (§6.12, TB's four answers): one path for every Export and Download button (`shared/documents/exports.js`: reserved in the request, made in the worker, `GET /exports/:id` while the screen waits, `ExportFile` in the contract), the Audit Log's export on it (§5, §7; no `NO_EMAIL` refusal any more), phones saving to Downloads or the iPhone share sheet, and every export file removed a day later by `export-cleanup`, which replaces `data-export-cleanup`. `vault.remove` takes an export a render had locked; `documents.generate` no longer locks one. The export email templates are gone.
- 19/10/2026 · AJ · A module's tab strip on a narrow desktop window (People, ESS, Settings and every other module): `Tabs` keeps the tabs that fit, the active one always among them, and folds the rest into More Tabs, a ⋯ menu at the end of the strip (dotted when a hidden tab has a count), instead of scrolling sideways. Phones keep the sideways row. FRONTEND_GUIDE §9.2 updated. TB to review.
- 19/10/2026 · AJ · The employee record's header shows the person's photo (`Employee360.photo_url`, the 384 px size; `ProfileHeader` gains `photo`), and Settings · Users and a role's people show each face (`UserRow.photo_url`, 192 px, read in `users.repo.js` through `shared/db/person.js`); initials when there is none. TB to review.
- 19/10/2026 · LA · §10, §13: the employee record gains an Attendance tab (the person's pattern,
  office, home and week, and Set Schedule for hybrid staff; `docs/guides/attendance.md` §6.13), which
  closes the open question on the attendance and location modal; the INTERIM
  `app/src/features/people/EmployeeDetails.tsx` is deleted. Record History names a schedule change
  Work schedule set.
- 19/10/2026 · AJ · Photos and Download My Data (`docs/guides/ess.md` §3 steps 1 and 8). The register row (`EmployeeRow.photo_url`), `PersonRef` and the 360's colleagues read the photo through `shared/db/person.js` (192 px; `organisation.photo.js` exports both sizes); the register shows faces, initials when none. The employee record gains Download Their Data, the CEO only (`POST /employees/:id/data-export`, `requireCeo`), the same workbook ESS builds, emailed to the CEO. Foundation pieces: `vault.remove` and `vault.removeFiles` (a kept-for-a-while file leaves the vault with `document.removed`; locked documents never), `workbookContext({ lines })` cover lines, `Avatar` size `2xl` and `PersonPicker`'s `photo`, the app's `usePhotos` cache (fetched once with the session, released after five minutes unseen and at sign-out), the `data-export-cleanup` scheduler. TB to review.
- 19/10/2026 · AJ · `employee` gained `photo_document_id` (1170): the person's photo, a vault document of type
  `employee_photo` that every signed-in colleague may read. `organisation.photo.js` sets and clears it
  (`employee.photo_updated`); ESS · My Profile is where a person changes their own (`docs/guides/ess.md`
  §3 step 1). The register, the 360 and the organogram cards do not show it yet: their rows gain
  `photo_url` next. TB to review.
- 19/10/2026 · TB · §6.7: ⌘K's actions gain Notification Settings, Turn On Notifications and Send
  Test Notification, run in the app like Mark All Read (`docs/guides/notifications.md`, web push
  brought forward from M6).
- 19/10/2026 · TB · §2, §4, §5, §6.3, §6.11, §10, §11: the brand files on Settings · Organisation
  (Logo, White Logo, Icon) and where each goes; one reader of the organisation profile
  (`shared/organisation/profile.js`) for settings, documents, system mail and signatures; the
  `mailbox.signature` capability seeded by `1129`.
- 19/10/2026 · LA · §4: Documents & Numbering gains Field Assignment (`field_assignment`, FA-0001,
  never reset), the number of each field assignment (`docs/guides/attendance.md` §6.12), seeded by
  `seeds/reference/1393`; the settings contract's `DOC_TYPES` and the screen's labels list it. The
  search provider's `scope` takes `through` for a record about several people (shared/search/provider.js).
- 19/10/2026 · LA · §4: Documents & Numbering gains Work Location Request (`location_request`,
  WLR-0001, never reset), the number of each work location request (`docs/guides/attendance.md`
  §6.11). Its scheme is seeded by `seeds/reference/1392`; the settings contract's `DOC_TYPES` and
  the screen's labels list it.
- 19/10/2026 · TB · §6.1, §6.5, §6.6, §10.1, §11, from a review of the roster as staging shows it.
  A VACANT row's Line Manager becomes the seat's line (the importer dropped it). `roles.json` can
  give a post outside the sheet its line manager (the Implementation Partner reports to the CTO).
  The sheet's corrections of 19/10/2026 are listed, and a row whose staff number is held by someone
  with its own name is that person (a corrected email no longer takes their number and makes a
  second record). Approvals, team scope and the notifications that
  follow it pass through a vacant seat to the first person above it, and loops through seats are
  refused. The import preview lists warning rows with the errors and counts them as problems. A
  preview's dotted lines no longer leak into its commit, and a link that writes nothing is no longer
  counted as an update.
- 18/10/2026 · AJ · §6.2: the leave staging seed `30_leave.js` (the mock's twelve sample requests on the
  real staff, through the leave service; LA to review) and `seeds/lib/` for code the build and staging
  seeds share.
- 18/10/2026 · TB · §6.1: a staff number the roster's sheet gives one of its people is theirs. The
  first administrator is created before any roster and is given 00001, which the sheet says is the
  CEO's, and the loader read that as a match and skipped the CEO. A holder the sheet does not name
  now moves to the next free number, keeping their record, login and roles; a holder the sheet does
  name is reported instead, and importing a sheet by hand moves nobody. Why the roster has never
  run on staging at all, and how to put it there, is `docs/runbooks/staff-roster.md`.
- 18/10/2026 · TB · §2, §6.10, §10, §11: Roles & Permissions redesigned from three drawn options per
  shell. Desktop is a split view (roles beside the role, Access, Details and People, Roles and Matrix
  views); the phone shows a role's modules by level, edited in a sheet. A module's access is one level
  (No Access, View, Add, Edit, Full) with Approve and Export beside it, mapped to the six actions on
  screen only, so the API and contract are unchanged. Review before save, a role's people, the ⓘ
  summary, the letters with help and a key, the unsaved-edits question and New Role in steps.
- 18/10/2026 · TB · §6.7: a Home tab the shell shows locked (Team, Alerts, Reports without their capability) stays hidden from ⌘K.
- 17/10/2026 · TB · Documents: `documents.repo.js` exports `REQUEST_STILL_OPEN`, the one rule for a request still waiting for its file, which Home's Documents Requested card reads instead of a copy. No behaviour changed.
- 17/10/2026 · TB · §5: `organisation.service.counts(client, scope, { today })` for Home's headcount,
  attrition and confirmations cards, the register's own definition; the counts above People ·
  Employees now count their 90 and 30 day windows from `lagos.today()` rather than the database's
  `current_date` (the same figures, except between midnight and 01:00 Lagos on a server in UTC).
- 17/10/2026 · TB · §6.3, §8, header: capabilities become a convention every module applies (README
  §5.2, BACKEND_GUIDE §5): one catalogue (`CAPABILITY_CATALOG`), seeded by the milestone's reference
  seed, checked after the grant (`route()` enforces the order; `requireAnyCapability` added), on
  `/me.capabilities`, mirrored in the shell and ⌘K, and held by `scripts/check/capabilities.js`.
  Every guide gains a Capabilities header row (`_TEMPLATE.md`).
- 17/10/2026 · TB · §4: Documents & Numbering gains Report Run (`report_run`, RPT-0001, never
  reset), the number of each report file Home generates. Its scheme is seeded by
  `seeds/reference/1199`; the settings contract's `DOC_TYPES` and the screen's labels list it.
- 17/10/2026 · TB · §2, §4, §10.1, §11: Nigeria's public holidays for 2026 and 2027 are seeded
  (`seeds/reference/0448`): the days the Public Holidays Act fixes as declared, and the Eids (from the
  Umm al-Qura calendar) and the weekday given for a weekend holiday as Expected, which `0410` adds and
  Confirm Holiday clears. A26 amended: a holiday set by law is not a business choice.
- 17/10/2026 · AJ · §6.5: the leave module now opens `leave.approval` and settles the request from its outcome; People · Leave (#26) approves and rejects through the workflow routes (`docs/guides/ess.md`).
- 17/10/2026 · TB · §6.7, §10.1: ⌘K gains Waiting on You (first, with nothing typed), open seats,
  preferred and middle names, the theme, density, Install App and Sign Out as actions, and one forgiven
  slip in screens and actions.
- 17/10/2026 · TB · §6.7: employees are also found by their work phone, typed any way (a `phones`
  option on search providers). §6.7 already promised it; track A's provider lacked the column.
- 17/10/2026 · TB · Track D built: the `workflow` routes (My Approvals and its count, one request,
  approve, reject, request changes, withdraw, and reassign from §11 with `0450`), Settings · Approvals
  (#72) on the real API (flows edited as new versions), the leave flow in `0499` (line manager, then
  Operations & People over 5 days), and ⌘K search on `GET /search` (screens with synonyms, actions,
  every module's records); the search coverage gate now holds screens, entity types and New actions.
  §2, §5, §6.5, §6.7, §7, §8, §10 and §11 say what was built.
- 17/10/2026 · TB · Track A built: the `organisation` module on the real API (the register, the
  employee 360, departments, vacant seats, reporting lines and the bounded tree), the staff importer,
  the roster loader that every deploy runs on staging and production, the staging seed, and People ·
  Employees (#24) with Org Chart (#91) and Organogram (#92). §2 marks the three screens built; §6.1
  gains the three things the sheet itself taught us (a column the whole sheet gets wrong is not
  imported, the two batch options only the loader sets, and a deploy that changes no file changes no
  record); §10.1 lists the register and the record as built; §13 records that Attendance Today waits
  on LA's attendance routes. Three additive changes outside the module, each in the PR: the import
  engine takes batch `options` and honours a service that answers "nothing to write",
  `numbering.advanceTo()`, and `blank()` in the contract for an optional field a form leaves empty.
  Import Staff on the register opens track B's Settings · Imports, which landed first. The API now
  registers every module's importers at boot, the way the worker already did (`http/module-loader.js`):
  the two tracks meet at the registry, and without it B's screen would list nothing to import.
- 17/10/2026 · TB · Track C built: `access` (roles created, edited and deleted, the grants matrix,
  field visibility and capabilities per role), `settings` (organisation profile, working week, public
  holidays, numbering schemes, the security rules within the `.env` floor) and `audit` (the log at 25
  with filters, the summary and the emailed Excel export, masked per reader), with Organisation (#69),
  Roles & Permissions (#71), Documents & Numbering (#76), Security (#78) and Audit Log (#79) on the
  real API. Migration `0400` adds `role_capability`, `role.two_step_required` and the audit indexes;
  `0449` seeds the §6.3 defaults; `PASSWORD_MIN_LENGTH` joins the `.env` floors. Required two-step by
  role adds the set-up step to sign-in, in `identity` and `security` (§6.4, `identity.md`). §4, §5,
  §6.3, §6.4, §7 to §11 updated.
- 19/10/2026 · TB · Track B: a file as a screen draws it is `MediaRef` (its shape, a PDF's page count,
  a video's length, the sizes made); the worker counts a PDF's pages and draws its first page
  (`document.page_count`, migration `1147`), and `document.derived` says when a file's sizes are ready.
  ESS · My Documents previews a PDF's pages drawn in the app and opens a PDF or a photo in the file
  viewer (`docs/guides/ess.md` §10). §5 and §7 updated.
- 17/10/2026 · TB · Track B built: the `imports` API over any registered importer, Settings · Imports
  (#93, the wizard and the history), the `documents` module (gated upload, download, versions,
  verification and document requests) and ESS · My Documents (#14) on the real API. Migration `0350`
  adds `document_request` and `document.verified_at`; §5 lists every route as built, §6.9 says what a
  document's status means, §10 carries the new screen's rows. The employee record's Documents tab
  waits for track A, which has now landed.
- 16/10/2026 · TB · The staff importer moved to track A with the roster loader, so A and B meet only
  at the import engine; Settings · Imports holds the wizard and history.
- 16/10/2026 · TB · First version: the remaining M0 and foundation work in four tracks, with TB's
  twenty decisions of 16/10/2026 (§6); the staff sheet and role map go into `seeds/staff/` with
  track A, the repository being private.
- 19/10/2026 · TB · Approval notices take copies in Settings · Notifications
  (`docs/guides/notifications.md` §6), each with wording for someone it is not waiting on; the new
  Approvals Waiting reminder (`workflow.reminded`) brings a waiting approval back to its approvers.
  Your import finished names its audience and takes no copies.
- 19/10/2026 · LA · Settings · Attendance Policy (#73) is built from the attendance guide, which owns it (§6.15): §2 and §6.8 point there.
- 20/10/2026 · TB · Settings gains a second tab, **System Health** (`system-health`), after
  Organisation. It is the first screen with a permission key of its own rather than `settings`:
  `system_health`, held by the Implementation Team and the System Administrator only, so a stack
  trace never reaches Operations & People, Management or the CEO. Its own guide is
  `docs/guides/system-health.md`; nothing else in Settings changes, and the tab is routed through
  the same `app/src/features/settings/index.tsx` switch as the rest.
- 20/10/2026 · GE · §6.1: the staff loader keeps a birthday the sheet gives as a day and month (`employee.birth_day`, `birth_month`, migration `1180`), on every deploy, so the Staff Community celebrations can post it.
- 20/10/2026 · GE · The outbox dispatcher is woken by each commit (`emit()` sends a Postgres NOTIFY, delivered on commit; `src/jobs/loops/outbox-wake.js` LISTENs) instead of waiting up to a second for its tick, which stays as the safety net (SYSTEM_ARCHITECTURE §6). Measured locally: posting 12 ms, the handlers 5 ms, the reader's refetch 14 ms, so the tick was most of the wait.
- 20/10/2026 · TB · Settings' System Health tab becomes three, **Status**, **Performance** and
  **Faults**, after TB walked the first release: one tab meant scrolling past the checks and the
  chart to reach the fault list, which is the part the IT team uses. The `system_health` permission
  key, the routes and the data are unchanged; only which tab each section sits on changes. Their
  guide is `docs/guides/system-health.md`.
- 20/10/2026 · TB · §6.14: system mail to `mycityapp.io` is no longer refused as a trapped route (System Health fault #1, every staging digest failing). Domains whose mailboxes are on the SMTP relay behind the host's spam-filter MX are named in `SMTP_LOCAL_DOMAINS` (default `mycityapp.io`) and not route-checked; every other domain still is.
- 20/10/2026 · TB · Settings · Integrations (#77) built with its own guide (`docs/guides/integrations.md`), brought forward from M9: §2 and §6.8 point there; Geoapify's key (§5, §6.13) and the local domains (§6.14) are kept there, with `GEOAPIFY_API_KEY` and `SMTP_LOCAL_DOMAINS` as the server file's fallback.
- 20/10/2026 · TB · §6.13: addresses are picked, never typed (F27), with their own guide, `docs/guides/addresses.md`, which now covers the `maps` module (taken off this guide's header). The reverse lookup became `GET /maps/pin`, open to everyone signed in for a point they pin as an address.
- 20/10/2026 · TB · Settings · Attendance Policy (#73) is dropped: policies live on Knowledge Hub · Policies (`docs/guides/policies.md`), brought forward from M10; §2 and §6.8 say so, and Settings · Approvals gains the Policy Approval route (and the Temporary Site route with attendance's PR 4).
- 20/10/2026 · TB · §6.5: an approval may exclude people from deciding it (`exclude_employee_ids` on `openInstance`, `workflow_instance.excluded_employee_ids`, `1455`), read by `canAct`, `waitingOnClause` and the stage's notice; attendance's temporary sites exclude everyone on them (attendance.md §6.11). §6.7: ⌘K's Add Work Site and Add Temporary Site; a screen may register a second action for the floating button (`useScreenAction(action, { second: true })`, Home's Add Work Site beside New). §6.8's Temporary Site route is built as it says.
- 22/10/2026 · TB · Performance PR 1: §6.5 adds the named-person approver (`employee_in_context`) and Settings · Approvals shows it; §6.1 adds MyCity's names (`seeds/staff/nomenclature.json`, applied by the loader before and after the sheet), the sheet and `roles.json` renamed to the October chart (five departments, the chart's titles, seven vacant seats, David under Chinyere).
- 25/10/2026 · JP · §6.16: History names the fields a change touched in the record's own words, not its column keys (`EMPLOYEE_FIELD_LABELS` in the contract), found while writing the M1 User Guide.
- 26/10/2026 · JP · From the User Guide audit's screen defects: More's settings icon reads My Security (a padlock) for a person without Settings, where it goes. Praxis AI's tile stays Assistant: a tile is one word (F17) and "Praxis" alone is not a name of this product (`check/provenance.js`).
- 26/10/2026 · JP · From the User Guide audit's screen defects and the owner's decision of 26/10/2026: Archive Record asks for a Last Day (`EmployeeArchive.left_on`, today unless given, never after today nor before the start), kept as `employee.left_on` so Attrition, 90 Days counts the leaver, and Restore clears it; the record carries `is_ceo` and the CEO's offers no Archive Record; the Reason is on the form system with the contract's 200 limit.
- 26/10/2026 · GE · The employee record gains Queries and Sanctions tabs for a viewer holding `queries` view (meeting 26/10/2026: TB saw them mixed with no distinction); each lists that person's records within the viewer's query visibility, and a row opens its query on Queries & Sanctions (§10.1).
- 29/10/2026 · JP · §5, §6.5, §7, §10 and §11: Settings · Approvals gains New Flow (`POST /settings/approvals`, `settings` create): a name, a module, up to 5 values and the stages, saved as version 1 with the key `<module>.<name>`. The flow lists as Not Used Yet until a module opens it; the guide's earlier "the flow's key, name and values are the code's" now holds for the flows the code ships.
- 04/11/2026 · AJ · Settings · Documents & Numbering lists M8's Budget (`budget`, BUD-2027-0001, yearly), seeded in 8099 and now in `shared/numbering/schemes.js` and the contract's `DOC_TYPES` with its label; 8100 takes out 8099's unused `expense_request` scheme (docs/guides/expenses.md §4).
- 14/11/2026 · TB · Found filming the Milestone 9 video (`docs/runbooks/training-videos.md` §7), §8: a custom role viewing People over everyone (Regional Lead) found no Employees tab, which only Settings holders saw; `/auth/me` and search's reader gain `scopes`, and the tab follows `people` view over `all`. The Audit Log named a record by an id's first eight characters ("Account · b225a5ee") and showed a role's grants as JSON: `AuditEntry.record_name` and values in words (`features/settings/auditValues.ts`); the export gains Record beside Record ID. Invite All Pending left every row Not Sent until a reload: Invited follows the request.
