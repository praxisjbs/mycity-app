# Employee Self-Service · Engineering Guide

| | |
|---|---|
| Owner | AJ |
| Milestone | M1 |
| Backend modules | `ess`, `leave` |
| Frontend paths | `app/src/features/ess/`, `app/src/features/attendance/EssAttendance.tsx`, `app/src/features/people/Leave.tsx` |
| Permission key(s) | `ess` (always `own` scope); `people` for People · Leave |
| Capabilities | none |
| Screens (PROGRESS.md rows) | #8 My Profile, #9 My Attendance, #87 Work Location Requests, #88 My Devices, #89 Policy Updates, #10 My Performance, #11 My Payslips, #12 My Leave, #13 My Queries, #56 My Requests (M8), #14 My Documents, #91 Org Chart, #90 My Security, #26 People · Leave |
| Status | Draft |
| Last changed | 07/12/2026 |

Sources: MILESTONES §6.3 and §18; REUSE_MAP §2.3; the internal workflow meeting of 12 October 2026
(AJ presenting ESS, TB reviewing). The demo (`demo.html`, Employee Self-Service) was updated on
13 October to match this guide, and on 14 October to the screen conventions (FRONTEND_GUIDE §5, §7,
§8); where they differ, this guide wins. Attendance inside ESS (My
Attendance, Work Location Requests, My Devices) is owned by LA and described in
`docs/guides/attendance.md`; Policy Updates is described in `docs/guides/policies.md` (TB); this
guide only says how those tabs sit in ESS.

---

## 1 · What it is for

Each member of staff's own record, in one place: their profile and work schedule, attendance,
performance, payslips, leave, queries and sanctions, documents, and how they sign in. It replaces
asking People for a copy of something. Named **Employee Self-Service**, never "My HR"; every tab
begins "My" because the module shows only the caller's own record (MILESTONES §18.1).

Used by every member of staff. People, managers and the CEO see other people's records in their own
modules (People, Performance, Queries & Sanctions, Payroll), never here.

## 2 · Screens affected

| Screen / tab (slug) | Where | Who sees it | What it shows | What a person can do there |
|---|---|---|---|---|
| ESS · My Profile (`my-profile`) | Staff app | Every employee, own record | Photo, personal details, employment details with the **work schedule**, bank details, next of kin, record history | Upload or change their photo; edit phone, address, next of kin and bank details (Edit Profile); download their data; go to My Security to change the password |
| ESS · My Attendance (`my-attendance`) | Staff app | Every employee, own record | Owned by LA: today, clock events and check-ins, exceptions, the person's temporary sites today and to come (attendance guide §1, §2) | Clock in and out, check in at each stop on a temporary site's day, report an issue, export the month |
| ESS · Work Location Requests (`work-location-requests`) | Staff app | Every employee | Owned by LA: the temporary sites they submitted or are on (attendance guide §6.11), and their work location requests made before its PR 4 | Add Work Site (the same sheet as Home's), Withdraw Submission while it waits; withdraw or cancel an old request |
| ESS · My Devices (`my-devices`) | Staff app | Every employee | Owned by LA: devices used to clock in, up to 3 | Register this device |
| ESS · Policy Updates (`policy-updates`) | Staff app | Every employee | Owned by TB (policies.md): every policy that applies to them, those to acknowledge first, as clean text or sentences with what changed; approvers, the versions waiting on them | Acknowledge, Later, Download PDF; an approver approves and signs |
| ESS · My Performance (`my-performance`) | Staff app | Every employee | Score to date, rating, this month's check-in, commitments on time, agreement; My Scorecard, This Month's Check-In, My Commitments (Performance PR 4), Rolls Up To, My Reviews, My PIP when open (Performance PR 3; `docs/guides/performance.md` §10) | Agree Scorecard, Disagree With Reason; Start Check-In, Save Draft, Submit Check-In, Dictate, Tidy With AI, Add Evidence, Change Score; open a review and download a closed one's PDF; a link to their own scorecard opens My Scorecard |
| ESS · My Payslips (`my-payslips`) | Staff app | Every employee | Payslips by year, gross, net, deductions, next payday, a month's payslip in a modal | Change year, open a month, download a PDF, email a copy, Download All of the year, open the deductions breakdown |
| ESS · My Leave (`my-leave`) | Staff app | Every employee | Entitlement, taken, upcoming, remaining, requests; a request they are the relief officer on, opened from its notice | Request leave with a relief officer and a handover note, cancel a request while it waits or before it starts, open a request or a figure's list, open the leave calendar, open a handover note |
| ESS · My Requests (`my-requests`) | Staff app | Every employee | Their own expense requests: KPI cards, the list, a request in the modal. Built by M8 (`docs/guides/expenses.md` §2, §10), listed here because it is an ESS tab | New Request, Edit, Send Again, Cancel Request |
| ESS · My Queries (`my-queries`) | Staff app | Every employee | One tab, a Queries and Sanctions switch: their queries (open first) and their sanctions | Respond to an open query; open a letter. Sanctions are read only |
| ESS · My Documents (`my-documents`) | Staff app | Every employee | Their vault: contracts, certificates, ID; signed, verified, expiring, missing | Upload a requested document, preview, download |
| ESS · My Training (`my-training`, M10) | Staff app | Every employee, own | Owned by TB (`knowledge.md`): the courses assigned to them (due first), in progress, completed with their certificates, and the Library | Start a course, Mark Done, Add Proof, Download Certificate, Take Notes (My Notes, their own) |
| ESS · My Security (`my-security`) | Staff app | Every employee | Password (when it was changed), two-step sign-in, the PIN, passkeys, where they are signed in, recent sign-ins with how each began; a link to My Devices | Change password; set up, change or turn off two-step (no Turn Off while a role they hold requires it) and choose how often it asks; new recovery codes; set, change or remove the PIN; add, rename or remove a passkey; sign out one device or all the others; open My Devices |
| Shell avatar (rail, phone top bar, More) | Staff app | Every employee | The photo from My Profile, or initials | |
| People · Employees (employee record) | Staff app | People; Download Their Data the CEO only | The same employee record | Where People edit the fields an employee cannot; the CEO asks for a copy of one person's data (Download Their Data) |
| People · Employees · Work Schedule tab | Staff app | People | Owned by LA: Work Setup and the person's work schedule | Where the work schedule shown in My Profile is set |
| People · Leave (`leave`) | Staff app | `people` view: Operations & People everyone, a line manager their team | Everyone's requests within that scope, the figures above them, each request's relief officer and handover note, who else in the department is away, the calendar of approved and waiting leave a month at a time | Approve or reject a request that waits on them (after reading its handover note), record leave for someone (`people` create), cancel granted leave before it ends (`people` edit), say on each leave type when a request needs a relief officer and a handover note (`people` edit) |
| Payroll · Payslips (M6) | Staff app | Payroll | The payslips ESS shows | Approving a run is what makes a payslip visible in ESS |
| Queries & Sanctions (M3) | Staff app | Managers, People, CEO | The queries and sanctions ESS shows | Raising and deciding them |
| Settings · Security (#78) | Staff app | `settings` view, edit | Session length, idle lock and password minimum within the server's floor; two-step by role; everyone's sessions; failed sign-ins | The rules My Security follows; a role that requires two-step makes its people set it up at their next sign-in (`docs/guides/foundation.md` §6.4) |
| Mobile bottom bar and More | Staff app, phone | Every employee | Self-Service is the fourth place in the bottom bar (F16) | |

## 3 · How the screens relate

1. **Photo.** An employee taps their avatar in My Profile (a + on it while there is none, a pencil
   once there is) → Profile Photo: the file goes through the upload engine as an `avatar` (cropped
   square to the face, metadata stripped, 96, 192 and 384 px) into the vault, as an `employee_photo`
   every signed-in colleague may read → `employee.photo_document_id` (1170) points at it →
   `employee.photo_updated`. My Profile and the shell avatar (rail, phone top bar, More, the lock
   screen) show it at 384 px; every list and card that names a person shows it at 192 px, because
   every person in a list is read through `shared/db/person.js` (`PersonRef.photo_url`): People ·
   Employees (the list, and the record's header at 384 px), Leave and Attendance, Devices,
   Worksites, Settings · Users and Roles, the Organogram and Org Chart, Staff
   Community (channels, direct messages, members, the profile panel, posts, celebrations,
   recognitions, the people pickers) and Home (Team, a card's records). Remove Photo clears the
   pointer and the initials return. `photo_url` is an API path fetched with the session, never a
   bare image link; the app fetches each one once and shares it between screens (`usePhotos`).
2. **Work schedule.** People set each person's work schedule on the record's Work Schedule tab, after
   Job (attendance guide §6.13, its PR 3) → My Profile shows it, read only: each day Working or Off,
   its hours and Office or Remote, or the Attendance policy's company hours when none is set (09:00
   to 17:00, Saturday 09:00 to 15:00). The person is told when it changes. Attendance judges
   lateness and absence against the same schedule. One source.
3. **Lateness to payslip.** Lateness that reaches an Attendance policy rule raises a query (the
   policy's breach, through Queries & Sanctions) → it appears in
   My Queries · Queries → the employee responds within 24 hours → if it is upheld a sanction is
   recorded (My Queries · Sanctions) and any deduction is accepted into the payroll run (M6) → the
   approved payslip shows it in My Payslips, and the Deductions figure opens the list of months with
   deductions, each with its query. If the query is waived nothing is deducted.
4. **Payslips** become visible when the CEO approves the run, which locks it (the pay day is one day for
   every month, the 30th unless MyCity sets another, a short month paying on its last day,
   `docs/guides/payroll.md` §6.11). From approval until the pay is transferred the month shows "In the run";
   before approval it has no row.
5. **Leave.** A request from My Leave names a relief officer (the colleague who covers while the
   person is away) and carries a handover note (a file, staged through the upload engine and claimed
   by the request into the vault) when its leave type asks for them (§6, Relief and handover) → it goes to
   the line manager, then to Operations & People when it is over 5 days (the leave flow,
   `docs/guides/foundation.md` §6.5, as configured on Settings · Approvals; no stage is added for the
   relief officer) → the approvers read the relief officer and open the handover note on People ·
   Leave, where they decide → approved, the relief officer is told (a notice that opens the request
   on their My Leave, with the handover note); approved leave withdrawn or cancelled later tells them
   again → approved leave counts down the entitlement and is never counted as absence by
   attendance.
6. **Documents.** People request a document (passport photograph, a certificate) → it shows as
   Missing in My Documents → the employee uploads it → People see it on the employee record. A
   missing document blocks onboarding for a new hire, nothing for a confirmed employee.
7. **Devices.** My Security links to My Devices (LA), where the up to 3 devices are registered. A
   clock-in from any other device is flagged to People.
8. **Download My Data.** An employee presses Download My Data on My Profile (or the CEO presses
   Download Their Data on a person's record in People · Employees) → `employee.data_export_requested`
   is written on the person's record with who asked, at once → after commit the worker gathers
   everything the person can see about themselves, 25 rows at a time through the screens' own
   reads (profile and employment, next of kin, the bank by its last four digits, record history,
   leave requests and balances, attendance days and punches without coordinates or device
   identifiers, the list of their documents, their sign-ins) → one workbook, a sheet per area and a
   cover (who, when, what each sheet holds, the NDPA line) → the vault as a restricted
   `data_export` the person and the CEO alone may open → downloaded on the device that asked, which
   waits for it (`docs/guides/foundation.md` §6.12); nothing is emailed → removed from the vault a
   day later (`export-cleanup`). The file is not listed in My Documents. Payslips are not in it: My
   Payslips' Download All hands the person a year's payslips as one PDF (`docs/guides/payroll.md` §13.2 item 45).

## 4 · Data

ESS is an aggregator (README §5.1): **no tables of its own**. It reads through other modules'
services, always for the caller's own `employee_id`.

| Table | Key columns | Notes |
|---|---|---|
| `employee` (organisation) | `employee_id`, `phone`, `address`, `next_of_kin`, `bank`, `photo_document_id` | The editable fields are written through the organisation service |
| attendance tables (LA) | see the attendance guide | Read for the work schedule |
| `payslip` (M6, payroll) | `payslip_id`, `payroll_run_id` (its `period`), `employee_id`, `status`, `earnings_total`, `deductions_total`, `net_pay`, `published_at` | Only `published` payslips are returned: those of a run the CEO approved (`docs/guides/payroll.md` §4.2) |
| `leave_type` (leave) | `code`, `name`, `policy.days_per_year`, `active`, `handover_every_request`, `handover_over_days` | The types People offer and each one's yearly allowance. Four are seeded (`1290`: Annual 20, Compassionate 5, Sick 12, Unpaid), by the team lead's decision of 17/10/2026; People add, change, retire and delete the rest on People · Leave. When a request of the type needs a relief officer and a handover note (`1210`, `1295`; §6): on every request, or when it is more than `handover_over_days` working days (null: never by length) |
| `leave_request`, `leave_balance` (leave) | `employee_id`, `leave_type_id`, `starts_on`, `ends_on`, `amount` (working days), `status`, `workflow_instance_id`, `recorded_by`, `relief_employee_id`, `handover_document_id` | `leave_balance` holds People's figure for one person and year; without one the type's allowance applies. `1200` checks the status and indexes the lists; `1210` adds the relief officer (an employee, `ON DELETE SET NULL`) and the handover note (a vault `document`, `ON DELETE SET NULL`), each indexed |
| `query`, `sanction` (M3) | `employee_id`, `status`, `outcome`, `deduction` | |
| `document` (vault) | `document_id`, `entity_type`, `entity_id`, `sensitivity` | `restricted` documents are readable by the subject in ESS (BACKEND_STRUCTURE §5) |
| identity and security tables | password, two-step, passkeys, PIN, sessions | Owned by `identity` and `security` |

Migration file(s): none for ESS. Leave: `migrations/1200_leave_requests.sql`, `seeds/reference/1290_seed_leave.sql` (the status list and the four types), `migrations/1210_leave_relief_handover.sql` (the relief officer, the handover note and each type's rule for them, every type more than 7 days by default), `seeds/reference/1295_seed_leave_handover.sql` (Annual on every request, TB 17/11/2026, an exception to A26 as `1290` is).

## 5 · API

Proposed, all under `/api/v1/ess`, all `own` scope. Writes go through the owning module's service.
Every list is paged at 25 (BACKEND_STRUCTURE §16). Contract in `packages/contract/schemas/ess.js`
(empty today).

| Method and path | Contract | Permission · scope | Paged | Notes |
|---|---|---|---|---|
| `GET /profile` | → `EssProfile` | `ess` · own | | Built 17/10/2026. From the employee 360; the account by its last four digits; the organisation's working week (each person's arrangement waits on attendance); `status` with the two probation dates (`confirmation_due_on`, `confirmed_on`), from which the screen draws the pill People's register shows (QA BG-058, 25/11/2026) |
| `PATCH /profile` | `EssProfileUpdate` → `EssProfile` | `ess` · own | | Built 17/10/2026. Only phone, home address (a `PlaceInput`: picked or pinned, never typed, F27), next of kin, bank, through the organisation service; an empty field is left as it is. `EssProfile` carries `home_address_place` for the edit form A bank change is audited and tells `people` edit holders |
| `GET /profile/history` | `PageQuery` → `EmployeeHistoryPage` | `ess` · own | yes | Built 17/10/2026. Record History: each event in plain words (`employee-360.service.js` `summaryOf`), reminders included ("Reminded to send commitments"); a key is never shown as it is stored (QA BG-060, 25/11/2026) |
| `POST /profile/photo` | multipart `file` (purpose `avatar`, 5 MB, an image) → `DocumentRef` (the stored file, as every upload answers) | `ess` · own | | Built 19/10/2026. Through `organisation.photo.setPhoto`; a file that is not an image is a 415 |
| `DELETE /profile/photo` | → `EssProfile` | `ess` · own | | Built 19/10/2026. Clears the pointer; the file stays in the vault |
| `POST /profile/export` | `EmptyBody` → `ExportFile` (documents, 202) | `ess` · own | | Built 19/10/2026. Download My Data (§3 step 8): the file reserved and the request audited at once, built after commit and downloaded where it was asked for. Pressed again the same Lagos day, the same file again; when the CEO already made one for this person that day, a 429 `DATA_EXPORT_LIMIT` |
| `GET /payslips` | `EssPayslipQuery` (`year`) → `PayslipPage` | `ess` · own | yes | Built 09/11/2026 (M6 PR 4). Published payslips of the year, newest month first; each carries its run's status and whether it has a deduction (`docs/guides/payroll.md` §5, §13.3 item 2) |
| `GET /payslips/summary` | `EssPayslipQuery` → `EssPayslipSummary` | `ess` · own | | Built 09/11/2026. Gross, Net Received, Payslips and Deductions over the year's published payslips; Next Payday by the pay day |
| `GET /payslips/:id` | → `PayslipDetail` | `ess` · own | | Built 09/11/2026. Its earning and deduction lines; someone else's, or one not yet published, is a 404 |
| `GET /payslips/:id/pdf` | → PDF | `ess` · own | | Built 09/11/2026. 409 `NOT_READY` while the document engine renders it |
| `POST /payslips/:id/email` | `EmptyBody` → `PayslipCopySent` | `ess` · own | | Built 09/11/2026. To the work email with the PDF attached, once a minute (429 `EMAIL_TOO_SOON`) |
| `POST /payslips/export` | `EssPayslipQuery` (`year`) → `ExportFile` (documents, 202) | `ess` · own | | Built 09/11/2026. Download All: the year's payslips as one PDF, a page each, kept 24 hours; 409 `NO_PAYSLIPS` for a year with none |
| `GET /deductions` | `PageQuery` → `EssDeductionPage` | `ess` · own | yes | Built 09/11/2026. Each instalment of a fine or an advance that is not cancelled, newest month first, with its place ("1 of 3") and the fine's query number |
| `GET /leave` | `EssLeaveListQuery` (`status`, `year`) → `LeavePage` | `ess` · own | yes | Built 17/10/2026. The caller's own requests |
| `GET /leave/calendar` | `EssLeaveCalendarQuery` (`month`) → `LeavePage` | `ess` · own, wider by rule | yes | Built 18/10/2026. Approved and waiting leave touching the month: the caller's own and everyone under them in the reporting tree; everyone for the CEO and People with scope all (Operations & People) (the team lead, 18/10/2026) |
| `GET /leave/balances` | `EssLeaveBalanceQuery` (`year`) → `LeaveBalances` | `ess` · own | | Built 17/10/2026. Every active type: entitled, taken, booked, pending, remaining |
| `GET /leave/check` | `LeaveRequestCheckQuery` (`leave_type_id`, `starts_on`, `ends_on`) → `LeaveRequestCheck` | `ess` · own | | Built 17/11/2026. The working days the span holds and whether its type asks for a relief officer and a handover note (§6), so Request Leave drops their Optional tags before Send |
| `GET /leave/relief-officers` | `LeaveReliefQuery` (`q`; `starts_on` and `ends_on` together) → `LeaveReliefPage` | `ess` · own | yes | Built 17/11/2026. Who may cover: active employees other than the caller, by name; with the dates, those away on any of them (waiting or approved leave) are left out. Request Leave's Relief Officer reads it 25 at a time (F32), and Praxis AI's card picks with it |
| `GET /leave/:id` | → `LeaveRequest` | `ess` · own | | Built 17/10/2026. Someone else's is a 404, unless it names the caller as its relief officer (17/11/2026): then it is theirs to read, its note left out |
| `POST /leave` | `LeaveRequestCreate` → `LeaveRequest` | `ess` · own | | Built 17/10/2026. Opens the `leave.approval` flow in the same transaction. From 17/11/2026 it takes `relief_employee_id` and `handover_document_id` (a file staged with `POST /documents`, purpose `document`), both required when the type asks for them (§6) |
| `POST /leave/:id/cancel` | `LeaveCancel` → `LeaveRequest` | `ess` · own | | Built 17/10/2026. While it waits (the approval is withdrawn too) or once granted until it starts |
| `GET /queries` | `EssQueryListQuery` (`status`: open, archived) → `MyQueryPage` | `ess` · own | yes | Contract in `schemas/queries.js` (queries guide §5) |
| `POST /queries/:id/response` | `QueryResponseCreate` → `MyQuery` | `ess` · own | | Through the queries service |
| `GET /sanctions` | `PageQuery` → `MySanctionPage` | `ess` · own | yes | Issued sanctions only; contract in `schemas/sanctions.js` |
| `GET /documents` | `DocumentListQuery` (`status`) → `DocumentListPage` | `ess` · own | yes | Built 17/10/2026. Documents held and ones People asked for, in one list |
| `GET /documents/summary` | → `DocumentSummary` | `ess` · own | | Built 17/10/2026. The five counts, over every row, not the page |
| `POST /documents` | multipart `EssDocumentUpload` → `DocumentRow` | `ess` · own | | Built 17/10/2026. Upload engine and vault; `document_request_id` answers a Missing row |
| `GET /performance` | → `MyPerformance` | `ess` · own | | Built 22/10/2026 (Performance PR 3). The check-in, its draft, submit, dictation and evidence, and My Reviews are `/performance/check-in*` and `/performance/reviews`: `docs/guides/performance.md` §5 |

Download Their Data is the organisation module's route, built by ESS (`ess.export.js`):
`POST /api/v1/employees/:id/data-export` (`EmptyBody` → `ExportFile`, 202), `people`
view then `requireCeo()`: anyone else is a 403, an unknown person a 404. The same workbook,
downloaded by the CEO, counted in the person's one a day.

People · Leave calls the `leave` module under `/api/v1/leave` (`schemas/leave.js`): `GET /requests` (`LeaveListQuery`: status, type, employee, `from` and `to` overlap, `live` for waiting and approved only (the Leave Calendar), search, sort), `GET /summary`, `GET /requests/:id`, `GET /requests/:id/clashes`, all `people` view within scope; `POST /requests` (`LeaveRecordCreate`, `people` create, approved at once); `POST /requests/:id/cancel` (`people` edit); `GET /types` (`ess` view, so every form can list them), `POST /types` and `PATCH /types/:id` (`people` create, edit; each type's `handover_every_request` and `handover_over_days` among their fields), `DELETE /types/:id` (`people` delete; refused with `LEAVE_TYPE_IN_USE` once a request or allowance names it, so it is retired instead); `GET /balances` (`LeaveBalanceQuery`: one person's year, `people` view within scope) and `PUT /balances` (`LeaveAllowanceSet`: one person's allowance of a type for a year, `null` back to the type's, `people` edit; the person is told). A waiting request is decided with the approval's own routes (`POST /workflow/instances/:id/approve`, `reject`), never a leave route. Every `LeaveRequest` carries `relief_employee` (a `PersonRef`, or null) and `handover` (the note's `DocumentRef`, or null); the note itself is opened with `GET /documents/:id/content`, the vault deciding who may (§8).

My Security calls the `identity` module's own-account routes (`/auth/security`, `/auth/password`,
`/auth/sessions`) and the `security` module's (`/security`, `/security/two-step*`,
`/security/passkeys*`, `/security/pin*`, `/security/confirm*`; `docs/guides/identity.md` §5); they
check ownership, not the `settings` grant (README §5.2).

## 6 · Rules and calculations

- Every ESS read and write is for the caller's own employee record. There is no parameter that
  selects another employee.
- An employee may change phone, address, next of kin, bank details and photo. Job title, salary,
  line manager and work schedule are changed only by People. Every change is audited; a bank
  change also notifies People. Edit Profile offers only the fields an employee may change, so no
  screen lists them; the bank account on the profile is the one expense refunds are paid into.
- The work schedule is read only in ESS and comes from attendance; hours come from the attendance
  policy in force.
- My Performance is the employee's quarter scorecard: score to date (the scored lines, weighted) and
  rating with the weight they rest on (`performance.md` §6.9), the month's check-in, and the closed reviews. The check-in reaches the reviewer only once
  submitted, and the reviewer's scores reach the employee only once the review is closed (A17,
  `docs/guides/performance.md` §6.12). Rolls Up To reads each linked line's path to the organisational
  goal, read only.
- A payslip is visible only once its run is approved and locked. The preview is the PDF the
  document engine produces for that payslip, not a screen layout; until that PDF has loaded the
  payslip is drawn from its own lines (`docs/guides/payroll.md` §10.3). A month whose run is
  approved and not yet paid reads In the run (`docs/guides/payroll.md` §13.1 item 28).
- MyCity runs simple payroll: staff are treated as contractors and consultants, so no screen
  mentions PAYE or pension in simple mode (12 October). Payroll itself is visible; only its advanced option
  (statutory deductions and salary grades) is switched on from a date on Payroll · Configurations (4
  November; `docs/guides/payroll.md` §13.1 is the record, and the single source for M6).
- A deduction reaches a payslip from an upheld query's fine, from attendance (lateness, early departure,
  absence) or as an advance's repayment. The Deductions figure opens every month that carried a fine or an
  advance, with its query reference for a fine.
- My Queries is one tab with a switch, Queries and Sanctions (meeting 26/10/2026: ESS has twelve
  tabs, TB); the response is written in rich text. The build flowchart is not shown
  to staff (TB, 12 October). The employee's response stays on the record beside the decision, and
  it is read before the decision is made, so disagreement goes in the response. Most queries close
  with no action. Who can see a query: §8.
- Leave is approved by the line manager, and by Operations & People too when it is over 5 days (a
  number they change on Settings · Approvals); the screen does not say so. People · Leave shows who
  else in the department is away on the same days (Also Away) before a request is decided.
- A request is counted in working days: the configured week (Monday to Saturday, A22) with public
  holidays left out, both ends included. It is refused when it ends before it starts, crosses New
  Year (two requests instead), has no working day in it, starts in the past (the employee's own),
  overlaps leave already waiting or granted, or would take the year past the type's allowance,
  counting what is granted and what still waits. A type with no allowance (Unpaid) has no ceiling.
  The two checks that need no data, ending before it starts and crossing New Year, are the
  contract's (`schemas/leave.js`), so Request Leave and Record Leave mark the Last Day as it is
  typed; the service keeps them too. A First Day before today is refused as it is typed by the date
  field's own range (its `min`), and the allowance is in sight beside each type (§10), so the
  person rarely meets either after Send (TB, 21/10/2026, faults #1 and #2). A request past the
  allowance is marked on the Last Day with both figures, the working days asked for and the days
  left ("32 working days, 19 left", `leave.balance.js`), for the employee and for People alike; its
  five-word predecessor was cut by the form to "Check this value" (QA DEF-08, 26/10/2026). Nothing
  is written when a request is refused, so the year's figures stay as they were. Request Leave says
  it before Send: once the type and both days are picked, `GET /leave/check` gives the working days,
  and the Last Day reads them with what the type's year would have left ("5 working days, 15 left
  after", or "5 working days" for a type with no allowance); past the allowance it is marked as Send's
  refusal would mark it ("32 working days, 19 left") and Send sends nothing (QA BG-061, 25/11/2026).
- A request names who it waits on (`LeaveRequest.approver_name`): the one person the waiting
  stage's snapshot names (the line manager, or whoever is above an empty seat; a login the stage
  was reassigned to; the CEO), and null when a role decides it, the stage's name (`waiting_on`)
  then saying who. Send Request's message, My Requests' Approver and People · Leave's Waiting On
  all read the person, else the stage (a cancelled request's Approver is empty: its Status says
  Cancelled, QA BG-059, 25/11/2026): "Sent to Kemi Alade", "Sent to Operations & People", or
  the name a flow edited on Settings · Approvals gives its stage. A flow with no stage that applies
  approves at once and reads "Leave approved" (QA OBS-05, 26/10/2026: the message said "Sent to
  your line manager" whatever the route).
- The allowance is People's figure for that person and year (`leave_balance`, set in Allowances) when
  they set one, otherwise the type's days a year. Taken is granted leave already started, Booked granted leave
  still to come, Pending what waits in the flow.
- The approval decides; the request copies the outcome after commit, and every read takes the
  approval's outcome until the copy lands, so a decided request never shows as Pending.
- The employee cancels their own request while it waits (the approval is withdrawn with it) or once
  granted until it starts. People cancel granted leave until it ends; a waiting request is theirs
  to decide in My Approvals. Leave People record is approved at once, with no flow, and the person
  is told.
- **Relief and handover** (Edidiong at the work progress review of 16/11/2026; TB's details of
  17/11/2026, not reopened). A request may name a **relief officer**, the colleague who covers for
  the person while they are away so open work is handed over, and carry a **handover note**, a file
  the person uploads. Both are required together when the request's type says so, else both are
  optional:
  - each leave type holds the rule, set by People on Leave Types without code: **every request**
    (`handover_every_request`), or a request **more than N working days** (`handover_over_days`,
    against `leave_request.amount`; null for never by length). A request needs both when its type
    says every request, or when its working days are more than the type's number;
  - Annual (`annual`) is every request; every other type, and a new type unless People say
    otherwise, is more than 7 working days (`1210`, `1295`). **The 7 is a company rule with no legal
    source** (TB, 17/11/2026: "for annual leave only, or any leave above 7 days"); People change it
    per type;
  - the relief officer is an active employee other than the person asking, and is refused when
    they are on leave waiting or approved on any of the same days (the clash check,
    `leave.clash.js` `reliefClash`, over the same overlap the person's own request is held to). The
    form picks them from a server list 25 at a time (F32), which leaves out whoever is away on the
    dates once both are chosen;
  - the note goes through the upload engine (`POST /documents`, purpose `document`: PDF, Word,
    Excel or a photo, up to 50 MB) and the vault; the request claims it in its own transaction
    (`vault.claim`, doc type `leave_handover`) and stores its `document_id`;
  - the relief officer is **notified only**, with no acceptance step (TB): told when the request is
    approved (by its flow; leave People record carries neither field), and again if approved leave
    is then withdrawn or cancelled. A request withdrawn while it waits tells them nothing, since they
    were never told;
  - the approval is the leave flow configured on Settings · Approvals, unchanged (TB: "it must go
    through the approval workflow from settings"). No stage is added; the approvers read the relief
    officer and open the note where they decide, on the request's record on People · Leave;
  - Record Leave (People recording leave already agreed) takes neither: it is not the person's own
    request, and a type's rule never holds it.
  The checks run in the request's transaction after the person's lock, beside the others above, and
  their refusals land on the fields: Relief Officer "Required", "Pick someone else", "Not on the
  staff", "Not active", "Away on those days"; Handover Note "Required" or, for a file that was not staged by the person,
  "Upload it again".
- Signed documents carry two hashes (content and artifact) and a public verification link on
  `go.mycityapp.io/verify/<ref>`.
- Changing the password ends the employee's other sessions. The password, two-step, passkey, PIN
  and session rules are `docs/guides/identity.md` §6. A passkey signs in with the fingerprint or face
  instead of the password and the code; the PIN unlocks the app and signs in on a browser the person
  has used, and attendance will use the same check to confirm a clock-in on a registered device.
- Adding or removing a way in needs a sign-in or a confirmation in the last 15 minutes; past it the
  screen asks Confirm It's You first.
- Up to 3 registered devices (attendance guide).
- Download My Data holds what the person can already see about themselves in the app, nothing
  more: the bank account by its last four digits, punches with their location check and the
  device's label but never coordinates or a device identifier, the documents as a list without the
  files, no salary or pay (a person's payslips are My Payslips' Download All). At most one file a day for a person,
  counting the CEO's Download Their Data for them; the limit is per Lagos day. Whoever asked
  pressing again that day gets the same file again, so a download that failed can be done again;
  anyone else is refused until tomorrow, and a file that failed does not count. The file is
  restricted (the person and the CEO alone may open it), downloaded on the device that asked, never
  emailed, and removed from the vault a day later.
- Every list that shows a person shows their photo at 192 px (`shared/db/person.js` chooses the
  sizes once, `organisation.photo.js` exports both); a person with none shows initials.
- Coming Soon: a tab whose module is not yet delivered shows a Coming Soon page naming the milestone
  and date (My Performance until M2, My Queries until M3, My Payslips until M6). What each milestone delivers is in
  MILESTONES, not on the page. The demo has a Prototype View switch for it, on desktop only.
- Copy a person reads: Title Case chrome, no em dashes, day-first dates, 25 per page.
- No footnote at the bottom of a page and no page subtitle that describes the page. Support text is
  a help term on the word it explains or a Details row at the foot of its card (FRONTEND_GUIDE
  §5.2); §10 lists each one. Everything else in this section stays off the screen.

## 7 · Events, jobs and notifications

| Event / job | When | Does |
|---|---|---|
| `employee.updated` (organisation) | After an own-profile change commits | Audit row with before and after |
| `leave_request.relief_covering` (`leave.events.js`) | A request naming a relief officer is approved (`settle`, after its approval completes) | "Relief cover: Ada Okafor", "Annual leave, 03/12/2026 to 10/12/2026." to the relief officer's login, opening the request on their My Leave (People · Leave for a reader with `people` view over it); People may copy it (`notifications.md` §6) |
| `leave_request.relief_released` (`leave.events.js`) | Approved leave naming a relief officer is cancelled, by the person before it starts or by People before it ends | "Relief cover cancelled", "Ada Okafor, Annual leave, 03/12/2026 to 10/12/2026." to the relief officer, opening the request as above |
| `employee.bank_details_changed` (`ess.events.js`) | After a bank change commits | "Bank details changed" to `people` edit holders within scope; never the account |
| `employee.photo_updated` | After a photo is set or removed (organisation, 19/10/2026) | Shell and Community pick up the new avatar |
| `employee.data_export_requested` (`ess.events.js`) | Download My Data or Download Their Data, at once | On the person's record with who asked (audit), with the restricted `data_export` file it reserved; after commit `ess.data_export` builds the workbook into that file, which the screen that asked downloads; nothing is emailed |
| `export-cleanup` (scheduler, every hour) | A file is a day old | Removes it from the vault (`vault.remove`, `document.removed`), as every export (`docs/guides/foundation.md` §6.12) |
| `payslip.published` (payroll, M6) | The CEO approves the run, which locks it | The payslip shows on My Payslips; "Your payslip is ready" in the bell and by email, opening My Payslips (`docs/guides/payroll.md` §7) |
| `query.raised` (M3) | Query raised against the employee | Notification opening My Queries |
| `document.requested` | People request a document | Notification opening My Documents |
| `auth.two_step_*`, `auth.passkey_*`, `auth.pin_*`, `auth.recovery_code*` | A way in added, changed, removed or used from My Security | Notice to the person, bell and email (`docs/guides/identity.md` §7) |

## 8 · Permissions and visibility by role

| Role | Sees | Can do |
|---|---|---|
| Employee | Their own record only | Everything in §2 for themselves |
| People, managers, CEO | Their own record only, in ESS | Other people's records are in People, Performance, Queries & Sanctions and Payroll |

A query raised against an employee is seen by the employee, whoever raised it, everyone who sees
every query (Operations & People, Management, Implementation) and the CEO.

Restricted documents (payslips, bank letters, ID) are readable by the subject in ESS and otherwise
only with the owning module's grant.

A leave request's handover note (`leave_handover`, personal) opens for the person who asked, the
relief officer it names, whoever may read its approval (the approvers named on any of its stages
and those who decided it, `workflow.service.mayRead`, which also reads the `people` view grant
within its scope), and, for a request with no approval, holders of `people` view within their scope;
the CEO as always. Anyone else is a 404 (`vault.defineAccess("leave_request")`, `leave.events.js`). A
relief officer reads the request they cover on My Leave (`GET /ess/leave/:id`), without its note to
the approver, and cannot cancel it.

Download My Data is the person's own; Download Their Data is the CEO's alone (`requireCeo`), not
People's or a manager's. The workbook opens for the person it is about and the CEO, nobody else.

## 9 · AI and search

- **AI reads** (`ess.ai.js`): built: the caller's own documents, leave requests (`my_leave.list`) and
  year (`my_leave.balances`); `leave.ai.js` reads leave requests within the asker's `people` scope,
  and counts them (`leave.summary`, `docs/guides/praxis-ai.md` §6.13; `LeaveSummaryQuery`: the
  list's filters, a department, a year or a period, `by` status, type, person, department or month):
  requests by status, days approved, taken, booked ahead and waiting, people, on leave today; by
  status and type always, then by person or department (20) or by month as series. One SQL over the
  requests (`leave.repo.aiSummary`), figures never rows. `my_leave.summary` (`ess.ai.js`, `ess` view,
  the person's own only; `praxis-ai.md` §6.13, People, performance and queries, Appendix B PR 7, built
  13/11/2026; `MyLeaveSummaryQuery`: a year): their requests (every one unless a year is asked, as My
  Leave lists them) and those waiting; the year's days entitled, taken, booked, waiting and left by
  leave type as stacked bars (Left never below zero); days taken by month (`leave.repo.aiMine`). It
  carries `my_leave.list`'s matrix probe; `my_leave.list` names it. `my_attendance.summary` is the
  person's own month (`attendance.md` §9).
  Still to come: the caller's own profile summary and open queries count (the
  caller's own payslips and deductions are `payslips.mine` and `deductions.mine`, M6 PR 6). Never another person's record. Paged at 25.
- **AI actions** (`docs/guides/praxis-ai.md` §6.11): `my_leave.request` (`ess.ai.js`; `ess` create,
  standard risk; input `LeaveRequestCreate`, Request Leave's own form: the type, the first and last
  day, a note; run `leave.service.request` for the person's own employee, so the type, the days,
  the clash and the year's allowance are its checks; the request read back with its link on My
  Leave; the card names the leave type, Edit picks it with Request Leave's own list, a type the model
  writes by name is matched among the active types (`src/shared/ai/named.js`, the matcher steps and
  late reasons share: the whole name, then the one name it begins, then the one name holding the
  word, "pay" for Leave Without Pay; never one of several), and asked for leave without a type it asks
  "Which leave type?" with the person's types and the days left of each, `praxis-ai.md` decision 32;
  then the first and last day off when they were not said, decision 34; from 17/11/2026 the card
  may name a relief officer, picked with Request Leave's own list (`relief_officer`) or matched by
  name among the people that list offers, but never carries a file: when the type and days need a
  handover note, its check refuses the press with `HANDOVER_NOTE_NEEDED` before anything is written,
  and the card's Add Handover Note opens Request Leave filled with the card's values, the relief
  officer among them (`LeaveRequestPrefill`), to add the note and send it there). For People: `leave.approve` and `leave.reject` (`leave.ai.js`; `people` approve, risk
  approval, so Confirm It's You within five minutes; up to 25 requests a press; inputs
  `LeaveApprove` and `LeaveReject`, a reason required to reject; the requests named who, type and
  days through `leave.service.cardRecords`; at the press every request must be in the person's
  `people` scope (`assertCardRequests`), then each is decided through the approval's own
  `workflow.service.decide` as People · Leave's Approve and Reject are, one after another, a request
  already decided, not waiting on them or their own its own line; `leave.service.decideMany`).
  People · Leave's forms are cards too (decision 33): **Record Leave** (`leave.record`, `people`
  create, risk approval, since it is approved at once and spends the person's year: the person in the
  reader's scope, the type matched by name, the days; `leave.service.record`), **Add Type**
  (`leave_types.add`: the name and the days a year, the code made from the name as New Leave Type
  makes it, `leave.service.codeOf`; from 17/11/2026 also when the type asks for a relief officer and
  a handover note, every request or more than a number of working days, 7 unless said) and **Save
  Type** (`leave_types.edit`, risk approval, since a
  changed allowance moves everyone's year: the type by its name, renamed, re-allowanced, retired,
  offered again, or its relief and handover rule changed; `updateType`). Every leave read
  (`leave.requests`, `my_leave.list`) returns each request's relief officer and handover note by
  name, never the file. And the person's own **Send Response** (`my_queries.respond`,
  `ess.ai.js`, `ess` create): the response to one of their own open queries, named by its number,
  in their own words, sent once through My Queries' own `ess.queries.respond`
  (`docs/guides/queries.md` §3 step 3).
- **AI routes**: "my payslip" → My Payslips; "request leave" → My Leave with `new=1`, Request
  Leave open and filled with the type, the days, the relief officer and the note the person gave
  (`leave.LeaveRequestPrefill`, `docs/guides/praxis-ai.md` §6.4); "change my password" → My
  Security; "upload my photo" → My Profile.
- **Search** (⌘K, the tabs' words in `src/shared/search/screens.js`): the tabs by name and the words people use: payslip, salary
  slip, leave, holiday, relief officer, handover, query, sanction, documents, contract, password,
  two-step. Leave requests are found on People · Leave by the person, the type or their relief
  officer's name (`leave.search.js`); a handover note is found from its request (route map
  `leave_request`), never on its own.

## 10 · On screen and mobile

What each screen shows open, what sits behind help, and how it is laid out on a phone
(FRONTEND_GUIDE §5, §7). **§3 and §6 are for engineers: nothing in them reaches a screen unless it
is listed here as tier 1 or tier 2.** Tier 3 (how the system works, why it was built this way,
reassurance nobody asked for) is never on a screen; say where it lives instead (this guide, the
manual, the AI assistant). Both tables are read by `scripts/check/guides.js`.

### 10.1 Content tiers

| Screen | Open (tier 1) | Behind help (tier 2) | Not on screen (tier 3), lives in |
|---|---|---|---|
| ESS · My Profile (`my-profile`) | The photo or initials, with a + (none yet) or a pencil, opening Profile Photo (Choose a Photo; Remove Photo while there is one); name, role and pills (the status pill People's register shows: Active, On Probation while a confirmation is due and not yet made, Suspended; arrangement; Reports To); Edit Profile, Change Password (opens My Security), Download My Data (busy while the file is made, then saved on this device: toast "Your data downloaded", or why not today); Personal (Full Name, Date of Birth, Phone, Work Email, Address); Employment (Job Title, Department, Line Manager, Start Date, Employment Type, Work Arrangement, Status) with the Work Schedule inside it (each day Office, Remote or Off, hours and place; a Set by People pill); Bank Details (Bank, Account Name, masked Account Number); Next of Kin; Record History (what was done in plain words, its date and time in Lagos, and who did it). Edit Profile, in steps: Contact (Phone, Home Address, picked from the search or pinned, never typed: `AddressField`, `docs/guides/addresses.md` §10), Next of Kin (Full Name, Relationship Optional, Phone), Bank (Bank, New Account Number Optional), Review; Cancel, Back, Next, Save Changes (Close when nothing changed) | Help terms on the card titles: Employment, "Only People can change these, including your work schedule."; Work Schedule, "Lateness is measured against these hours."; Bank Details, "Expense refunds are paid into this account. A change is logged and People are notified." On the New Account Number label: "Leave blank to keep the account ending 4417. A bank change is logged and People are notified." | The What You Can Change card (which fields an employee may change; a bank change logged): §6, and Edit Profile offers only those fields. "Every change to this record is written to the audit log": §6, §7. Where the schedule comes from and that approved leave never counts as absence: §3 steps 2 and 5. The page subtitle "What People see, and what you can change yourself" is removed |
| ESS · My Attendance (`my-attendance`) | Owned by LA: the attendance guide §1, §2 | The attendance guide | The attendance guide. ESS strips the "A correction never overwrites a punch" footnote from LA's page (attendance guide §5) |
| ESS · Work Location Requests (`work-location-requests`) | Owned by LA: the attendance guide §6 | The attendance guide | The attendance guide §6 |
| ESS · My Devices (`my-devices`) | Owned by LA: the attendance guide §1 | The attendance guide | The attendance guide §1, §7 (device rules) |
| ESS · Policy Updates (`policy-updates`) | Owned by TB: policies.md §10.1 | policies.md | policies.md §6 |
| ESS · My Performance (`my-performance`) | As `docs/guides/performance.md` §10.1 lists: the quarter and reviewer (desktop subtitle); Score to Date, Rating (with the weight scored under it once a review has closed, "70 of 100 scored", its meaning behind Rating's help), This Month, Commitments On Time, Agreement; a banner when something waits (Agree Scorecard, or Start Check-In with its due date); My Scorecard, This Month's Check-In, My Commitments (this month's, each with its state and original date, Send Commitments while some are not sent), Rolls Up To, My Reviews, My PIP when open | Help terms on Score to Date, Change Score and Evidence (performance §10.1) | How scoring and the review chain work: performance §6.9, §6.12 |
| ESS · My Payslips (`my-payslips`) | The year (‹ year ›, from the start year to this one), Download All; Gross, Net Received, Payslips, Deductions (View Details), Next Payday; 2026 Payslips (Month, Net, Status: Paid, Paid with a deduction, In the run); a month opens its payslip in the modal (its PDF, Preparing while it renders) with Download PDF and Email a Copy. Deductions opens Salary Deductions (Month, Amount, Reason, Query, Outcome; Open My Queries). A link to a payslip opens it; a link to a deduction opens Salary Deductions | Help term on **In the run**: approved, and the pay is not yet transferred | "This is the document the engine produces": §6. A deduction only from an upheld query, waived means nothing deducted: §3 step 3, §6. No PAYE or pension line: §6. Visible once the CEO approves, the pay day the 30th unless set: §3 step 4. The Salary Deductions subtitle and "Click a month to preview it" are removed |
| ESS · My Leave (`my-leave`) | "2026 entitlement" (desktop subtitle); Leave Calendar (a month of approved and waiting leave, the reader's own marked You and in yellow, waiting ones marked Waiting; this year and next) and Request Leave; Entitlement, Taken, Approved Upcoming, Remaining, each opening its list or request (Taken: Leave Taken, the year's approved leave that has begun; Approved Upcoming: the next booked leave, read on its own, and nothing when none is booked); My Requests (Type, From, To, Days, Approver: the person it waits on by name, else the stage, as §6 says, and empty for a cancelled request; Status), a row opens the request (Type, From, To, Days, Approver, Status, Relief Officer, Handover Note with Open Note, Note) with Cancel Request while it waits or before it starts, which asks first (Keep It, Cancel Request); a link naming a request (`?id=`, a notice) opens it the same way, and one the reader is the relief officer on opens read only (Employee, Type, From, To, Days, Status, Relief Officer, Handover Note with Open Note; no Note, no Cancel Request); Entitlement by type (allowance, bar, taken, booked, pending, left; No set allowance for a type without one). Request Leave: Leave Type (the types People offer, each with what is left of the year the First Day falls in: "Annual · 12 days left"; a type with no allowance by its name alone), First Day and Last Day (DD/MM/YYYY; a typed day the calendar greys out reads "Pick 21/10/2026 or later" at once, a Last Day in another year "Ends in another year"; once the type and both days are picked, under Last Day the working days and what would be left, "5 working days, 15 left after", and one past the allowance marked "32 working days, 19 left" before Send), Relief Officer (active colleagues, never the reader, 25 at a time as the menu scrolls; once both days are picked, those away on any of them are left out; a refusal's mark shows on it), Handover Note (the upload box "PDF, Word, Excel or a photo, up to 50 MB", the file's name with Replace once it arrived), each Optional unless the type and days ask for them, when the Optional tag goes (read from `GET /ess/leave/check` once the type and both days are picked); Note (Optional); Cancel, Send Request, whose message names who it went to ("Sent to Kemi Alade") | Help terms: Relief Officer, "The colleague who covers your work while you are away. They are told once your leave is approved."; Handover Note, "Your open work and where to find it, for your relief officer and your approvers." | "Leave is approved by your line manager in one step" and "The calendar shows clashes before you submit": §3 step 5, §6. Which types need a relief officer and a handover note, and the 7 days: §6, Relief and handover; the screen only drops the Optional tags. That the relief officer is told and need not accept: §6 |
| ESS · My Queries (`my-queries`) | The Queries and Sanctions switch, each with its count; Queries (Number, Subject, Raised, Status), open ones first, the picked query beside the list with View Letter and Respond; Sanctions (Sanction, Query, Reason, Date, Fine), each opening its letter. Owned by the queries guide §10 | Help on Respond By | The 24 hours to respond: §3 step 3 (an open query shows its own due time). "Most queries close with no action", the response kept beside the decision, disagreement read before the decision: §6. Who can see a query: §8. A deduction only after an upheld sanction: §3 step 3. The flowchart and the page subtitle are removed |
| ESS · My Documents (`my-documents`) | Upload Document (What Is It, then the drop box "PDF, Word, Excel or a photo, up to 50 MB", the vault's document limit and types; the upload starts as soon as the file is chosen; a larger file is refused before it is sent, "Larger than 15 MB"); Documents, Signed, Verified, Expiring, Missing; Vault (Document, Uploaded, Status, Expires); a row opens the document (Uploaded, Status, Expires, Reference; View File on a PDF or a photo, which opens it full screen in the file viewer with Download and, on a phone, Share; Download, or Upload Document on a missing one); the chosen document's preview, a PDF's pages drawn in the app | None | "Signed documents carry two hashes and a public verification link": §6. What each status means: `docs/guides/foundation.md` §6.9. A missing document blocks onboarding only for a new hire: §3 step 6, §11. The "Your vault" subtitle and "Click any row to preview it" are removed |
| ESS · My Security (`my-security`) | Password (when it was changed, or Not changed yet; Change Password); Two-Step Sign-In (On or Off; Ask for a Code: Every Sign-In, Once a Day, Once a Month; the recovery codes left; Set Up Two-Step, New Codes, Change App, Turn Off); PIN (On or Off, Changed or Not set; Set PIN, Change PIN, Remove PIN); Passkeys (Name with This Device, Added, Last Used; Add Passkey; a passkey opens Name, Save Name, Remove Passkey); Clock-In Devices (each registered or new device with its platform, status, last clock-in and This Device; Manage My Devices); Signed In (Device with its address, Signed In, This Device or Sign Out; Sign Out Others when there are others); Recent Sign-Ins (When, Device, Method, Address, Status). Change Password, Set PIN (New PIN, Confirm PIN), Set Up Two-Step (the QR code, the key, Code From App, Turn On; then the ten codes and Copy Codes) and Confirm It's You (Confirm With; Password or PIN; Confirm or Use Passkey) are forms. Sign Out, Turn Off, New Codes, Remove PIN and Remove Passkey ask first | Help terms on the card titles: Two-Step Sign-In, "A code from an authenticator app on your phone after your password or PIN, on a device that has not given one lately. A passkey needs no code."; PIN, "Four digits that unlock the app, and sign you in on a device you have signed in on before." | The page subtitle "Your password and where you are signed in" is removed. Where devices are managed and the flag on others: §3 step 7. The password, two-step, passkey and PIN rules, the window, the other sessions ending on a change, and the session limits: `docs/guides/identity.md` §6 |
| Shell avatar (rail, phone top bar, More) | The photo from My Profile, or initials | None | Where the photo is stored and who reads it: §3 step 1 |
| Every list and card that names a person | Their photo, or their initials | None | The sizes and how photos are fetched: §3 step 1, §6 |
| People · Employees (employee record) | Owned by People: that module's guide | That module's guide | That module's guide |
| People · Employees · Attendance setup | Owned by LA: the attendance guide §3 | The attendance guide | The attendance guide §3 |
| People · Leave (`leave`) | The month (desktop subtitle); Leave Calendar, Record Leave (`people` create); On Leave Today, Pending Approval, Starting Soon (Next 14 days), Approved This Year; search and the status chips (All, Pending, Approved, Rejected, Cancelled); Requests (Employee, Type, From, To, Days, Status); a request opens beside the list on desktop (the first waiting one shows unasked, or the one `?id=` names from Need You, ⌘K or a notification) and in a sheet on a phone (FRONTEND_FOUNDATION F31; `?id=` opens it there too): Employee, Type, From, To, Days, Status, Waiting On (the person by name, else the stage), Recorded By, Relief Officer, Handover Note (Open Note), Reason, Also Away (who else in the department, with their dates and status), Approve and Reject (Reject asks for a Reason) when it waits on the reader now (the approval's `can_decide`, read from `GET /workflow/instances/:id`), Cancel Leave when granted and not ended. Leave Calendar: a month picker, this year and next, approved and waiting leave (a waiting name marked Waiting). Record Leave: Employee (active staff only; a refusal's mark shows on it), Leave Type, First Day, Last Day, Note (Optional); Cancel, Record Leave. Leave Types: Add Type (`people` create); Type, Allowance, Handover (Every Request, Over 7 Days, Never), Status; a type opens Name (at most 80 characters; its code is made from it, `type_` before a name too short), Days a Year (Optional), Handover Needed (Every Request, Longer Leave, Never; Add Type starts at Longer Leave), Longer Than (Days) while Longer Leave is chosen (7 on a new type), Offered, with Delete Type (`people` delete), Cancel, Save Type. Allowances: Employee, Year, each type's entitled, taken, booked and left; Set opens Days (Optional), Cancel, Save Allowance | Help terms: Days a Year, "Working days each person gets a year. Leave empty for a type with no limit, such as unpaid leave."; Days, "Leave empty to use the type's usual allowance."; Handover Needed, "When a request of this type must name a relief officer and carry a handover note."; Relief Officer, "The colleague who covers while they are away. Told once the leave is approved." | Who approves at which length: §6 and Settings · Approvals. The checks a request must pass: §6 |
| Payroll · Payslips (M6) | Owned by Payroll (M6 guide) | The M6 guide | The M6 guide |
| Queries & Sanctions (M3) | Owned by Queries & Sanctions (M3 guide) | The M3 guide | The M3 guide |
| Settings · Security (M9) | Owned by Settings (M9 guide) | The M9 guide | The M9 guide |
| Mobile bottom bar and More | Owned by the frontend foundation (FRONTEND_GUIDE §7, §9.2); Self-Service is a place in the bottom bar | None | FRONTEND_GUIDE §7 |

On a tab whose module is not delivered yet (§6, Coming Soon) the screen shows the tab title, a clock
icon, the milestone and date as a pill and "Coming Soon"; the demo adds View Full Design. What the
milestone delivers is in MILESTONES, not on the page. The demo's Prototype View switch (Full Design,
Delivered at M1) is a demo device for the client and shows on desktop only; the real app shows
Coming Soon from the module's delivery state.

### 10.2 Phone layout

| Screen | First on a phone | Left off a phone | Main action | Navigation |
|---|---|---|---|---|
| ESS · My Profile (`my-profile`) | Edit Profile beside the title; the profile card (photo or initials, name, role, pills, Change Password, Download My Data); then icon cards two to a row: Personal, Employment (with the work schedule), Bank Details, Next of Kin, Record History | Every card's detail: each icon card opens it as a bottom sheet, with its help terms; the Prototype View switch | Edit Profile opens the steps as a full sheet, Save Changes full width at its foot | ESS from the menu drawer; the tabs along the top scroll sideways |
| ESS · My Attendance (`my-attendance`) | As the attendance guide §10.2: Today's card, Temporary Sites as cards when there are any (then field assignments made before its PR 4), the four figures two to a row, then open exceptions and the days as cards | The subtitle; a day's punches and an exception's note, each in a bottom sheet | As the attendance guide | As My Profile |
| ESS · Work Location Requests (`work-location-requests`) | As the attendance guide §10.2: site cards, then old request cards while any is listed | As the attendance guide | Add Work Site, as the attendance guide | As My Profile |
| ESS · My Devices (`my-devices`) | As the attendance guide §10.2: the device cards with their status | The subtitle; a device's detail in a bottom sheet | Register This Device, as the attendance guide | As My Profile |
| ESS · Policy Updates (`policy-updates`) | As policies.md §10.2: To Acknowledge cards with Acknowledge full width, then policy cards | The subtitle | Acknowledge, as policies.md | As My Profile |
| ESS · My Performance (`my-performance`) | The banner when something waits, the five figures two to a row, then icon cards: My Scorecard, This Month's Check-In, My Commitments (this month's count and how many on time), Rolls Up To, My Reviews, My PIP | The subtitle; the month columns of My Scorecard | Start Check-In, full width; the check-in is a full-screen sheet, one line per card, Submit Check-In in its footer | As My Profile |
| ESS · My Payslips (`my-payslips`) | The year switcher (44 px targets) and Download All; the stats two to a row (Gross left off); then the months as a list with a status pill | The subtitle, the Gross figure; a month opens its payslip in a modal on desktop at every width and as a full sheet on a phone (F31 as amended for payslips, `docs/guides/payroll.md` §10.3) | Download PDF, at the foot of the month's sheet or modal, Email a Copy beside it | As My Profile |
| ESS · My Leave (`my-leave`) | Request Leave; the four KPI cards two to a row, each opening its list as a sheet; icon cards My Requests and Entitlement | The subtitle; the requests table (a list in the My Requests sheet); the entitlement card (its sheet) | Request Leave opens the form as a full sheet (Relief Officer's list a sheet of 44 px rows, Handover Note's box a full-width tap target), Send Request full width; a request, its own or one they cover, opens in a bottom sheet with Open Note and Cancel Request full width | As My Profile |
| ESS · My Queries (`my-queries`) | The switch as a segmented control at the top, then the chosen list as cards | The Number and Query columns | A tapped query opens in a sheet with Respond at its foot; a sanction opens its letter | As My Profile |
| ESS · My Documents (`my-documents`) | Upload Document; the five stats; the documents as a list with a status pill | The Expires column, and the preview beside the list: a document opens its details as a sheet, with View File (the file viewer, full screen, swiped and pinched) and Download | Upload Document; on a missing document, Upload Document in its sheet | As My Profile |
| ESS · My Security (`my-security`) | Icon cards two to a row: Password, Two-Step Sign-In, Passkeys, PIN, Signed In, Recent Sign-Ins, Clock-In Devices, each with its state (Changed date, On or Off, how many passkeys or devices) | Every card's detail, each in a sheet (the sign-in and passkey lists as cards) | Change Password, Save PIN and Turn On open their forms as sheets, the primary full width; Add Passkey makes the phone's own passkey (the fingerprint or face) | As My Profile |
| Shell avatar (rail, phone top bar, More) | The avatar at the right of the phone top bar; it opens More, whose top row is the person with Theme, Density and Settings | The rail itself | None | The phone top bar |
| People · Employees (employee record) | Owned by People | That module's guide | That module's guide | That module's guide |
| People · Employees · Attendance setup | Owned by LA | The attendance guide | The attendance guide | The attendance guide |
| People · Leave (`leave`) | The four figures two to a row, the search and chips, then the requests as cards | The subtitle; the request beside the list: nothing opens until a request is tapped | Tap a request: it opens in a sheet over the list, with Relief Officer and Open Note in its details, Approve full width at its foot with Reject above it (Cancel Leave the same) (F31); Record Leave opens the form as a full sheet; Leave Types' form in its sheet, Handover Needed as a segmented control | People from the menu; the tabs along the top scroll sideways |
| Payroll · Payslips (M6) | Owned by Payroll | The M6 guide | The M6 guide | The M6 guide |
| Queries & Sanctions (M3) | Owned by Queries & Sanctions | The M3 guide | The M3 guide | The M3 guide |
| Settings · Security (M9) | Owned by Settings | The M9 guide | The M9 guide | The M9 guide |
| Mobile bottom bar and More | Owned by the frontend foundation: the bottom bar (Home, Workspace, Community, Self-Service, More, F16) and More's launcher grid (F17) | The desktop rail | None | FRONTEND_GUIDE §7 |

On desktop each tab shows its sections in full; a review, a request, a KPI card, a document, the
Deductions figure and every form open the shared modal.

## 11 · Edge cases

- **No photo**: initials, with the + to upload.
- **Payslip not yet approved**: the month has no row until the CEO approves its run; approved and not yet
  paid, it reads "In the run" (`docs/guides/payroll.md` §13.1 item 28). Until its PDF has rendered the
  payslip shows Preparing and no Download PDF.
- **A year with no payslips** (before the start date): the year switcher stops at the start year.
- **Employee on leave**: attendance actions are unavailable (attendance guide); ESS is otherwise open.
- **Suspended employee**: no access to the app at all, ESS included (attendance guide §2).
- **Missing document on a new hire**: blocks onboarding; on a confirmed employee it blocks nothing.
- **A document People asked for twice**: two Missing rows, each answered on its own.
- **A document already given**: uploading against the same request again is refused, saying it arrived.
- **Fourth device**: refused; the employee removes one first (My Devices).
- **Bank details changed by mistake**: People are notified and can revert; the audit keeps both.
- **A relief officer who goes on leave later**: a request already approved keeps them; nothing
  re-checks it. A new request naming them on those days is refused ("Away on those days").
- **A relief officer suspended or leaving**: kept on the request as it was; never told, as nobody
  suspended is (`notifications.md` §6).
- **A leave type's rule changed while someone fills the form**: Send is held to the rule in force
  at the press; a newly required field reads "Required".
- **A handover note uploaded and the form then cancelled**: the staged file stays the uploader's
  own, unclaimed, and nothing reads it.
- **Praxis AI asked for leave that needs a handover note**: the card names the relief officer but
  cannot carry a file, so its press is refused with Add Handover Note, which opens Request Leave
  filled; nothing is written until the person sends the form.

## 12 · Donor code

| From | File | Change on the way in |
|---|---|---|
| pixie | `src/shared/hr_payroll/hr_ops.service.js` (1,633), `hr_ops.repo.js` (1,354) | Self-service dashboard and the lateness to query to waive or uphold loop; read through other modules' services, no repo of its own |
| pixie | `apps/admin/src/pages/hr/MyHrPage.tsx` | Renamed Employee Self-Service |
| pixie | `src/shared/hr_payroll/staff_documents.*` (952) | Through the vault |
| praxis-ls | `client/src/features/hr/employee-360.tsx` (2,420) | Layout reference for My Profile |
| praxis-ls | `src/modules/hr/leave_allowance/` (1,119) | Leave requests and balances |
| pixie | `apps/admin/src/pages/Iam*` and device enrolment | Reference for My Security and My Devices |

## 13 · Open questions

- **My Security** is an eighth ESS tab (TB, 12 October). It is not in the approved inventory
  (MILESTONES §18), which lists seven; with LA's three attendance tabs ESS now shows eleven. Needs
  sign off before the inventory, the route table and the permission catalogue are changed. TB.
- **Device approval**: the 12 October meeting said a registered device is accepted without People
  approving it; My Devices (LA) currently says People review a new device. LA and TB to agree.
- ~~**My Payslips visibility** while Payroll is an advanced option: hide the tab, or show Coming Soon?~~ Settled
  08/11/2026: Payroll is not hidden behind the advanced option (that is only statutory and grades,
  `docs/guides/payroll.md` §13.1). The tab shows to every employee; with no published payslip it says so,
  and M6's API is built (PR 7, 11/11/2026), so Coming Soon is gone.

## 14 · Change log

- 07/12/2026 · JP · §6 and §10: My Documents and My Leave's handover note take 50 MB (the `document` purpose, was 15 MB); the drop box reads "up to 50 MB" and a file over it says *Larger than 50 MB*. The chapter and its pictures follow.
- 25/11/2026 · JP · QA BG-058, BG-059, BG-060, BG-061, BG-046 (JBS Praxis decisions, 25/11/2026). My Profile's status pill is the one People's register shows, drawn by the same rule (`app/src/features/people/status.ts`) from `status` and the two probation dates `EssProfile` now carries in place of `confirmed` (§5, §10): a person with no confirmation due reads Active, not On Probation. My Requests' Approver is empty for a cancelled request (§6, §10). Record History words every event, reminders kept in plain words ("Reminded to send commitments"), a key never shown raw (§5; `foundation.md` §6.16), and dates each change in Lagos time with its time (§10). Request Leave shows the working days and what would be left under Last Day before Send, and marks a request past the allowance there (§6, §10). Tests: `src/modules/ess/ess.test.js`, `tests/integration/ess-profile.test.js`, `app/src/features/ess/Profile.test.tsx`, `app/src/features/ess/Leave.test.tsx`, `app/src/features/people/Leave.test.tsx`.
- 24/11/2026 · JP · BG-012: My Performance shows the weight the rating rests on under Rating ("70 of 100 scored", from `weight_scored` and `weight_total` on `GET /ess/performance`'s scorecard), with Rating's help saying unscored and Not Assessable lines are left out (`docs/guides/performance.md` §6.9, §10.1).
- 24/11/2026 · JP · My Security: Change Password marks *Contains your email name* as the password is typed, from the contract's `identity.passwordProblem`, as the reset page now does (`identity.md` §6 Passwords; fault #14 of the 23/11 staging brief).
- 17/11/2026 · JP · Relief officer and handover note on a leave request (Edidiong, work progress review 16/11/2026; TB's details 17/11/2026): §2, §3 step 5, §4, §5 (`GET /ess/leave/check`, `GET /ess/leave/relief-officers`, the request's new fields, a relief officer reading the request they cover), §6 (Relief and handover: each type's rule, Annual every request, every other type more than 7 working days, a company rule with no legal source; the relief officer active, not the person, not away; notified only; the leave flow unchanged), §7 (`leave_request.relief_covering`, `leave_request.relief_released`), §8 (who opens the note), §9 (the card names a relief officer and sends the person to the form for the note), §10, §11. Leave has no Edit or Send Again (a request is cancelled and asked again), so there is nothing for them to carry; the assistant's Request Leave button carries the relief officer.
- 13/11/2026 · JP · §9: `my_leave.summary`, the person's own leave in figures by type for Praxis AI's Overview (`praxis-ai.md` Appendix B PR 7). No screen of ESS changed.
- 13/11/2026 · JP · M6 PR 8: the stale payroll lines brought to what M6 built (the `payslip` row's columns and `published` rule, the `payslip.published` event in place of `payroll.run_approved`, the Coming Soon examples as past); Download My Data keeps no payslips, which My Payslips' Download All hands over (`docs/guides/payroll.md` §13.2 item 45).
- 13/11/2026 · TB · ESS · My Training (#110): Download Word under My Notes saves the note and downloads it as a Word file, the person's alone (`knowledge.md` §6.13, §5).
- 12/11/2026 · TB · ESS · My Training (#110): Take Notes opens My Notes, the person's own running note on the course, floating over it (`knowledge.md` §6.13, §10).
- 11/11/2026 · TB · ESS · My Training (#110): a PDF grows to its pages, so the course scrolls through it to the item's actions and back; All Items at the item's foot too; an item, or the way back, starts at the course's top (`knowledge.md` §10, §14).
- 11/11/2026 · TB · ESS · My Training (#110) built on the contract (M10 PR 5, `knowledge.md` §10): To Do,
  In Progress, Completed and Library, a course beside the list (a sheet on a phone) with its items
  opened in place, Mark Done, Start Course and Add Proof. `?id=` opens a course by its id or the
  person's enrolment's, so ESS's screen switch now passes the record id to My Training.
- 11/11/2026 · JP · M6 PR 7 rebuilt My Payslips on the contract (`app/src/features/ess/Payslips.tsx`, on `features/payroll/parts.tsx`; `docs/guides/payroll.md` Appendix A): a month opens its payslip in the shared Modal at every desktop width and as a full sheet on a phone (F31 as amended for payslips), its PDF once rendered, with Download PDF and Email a Copy; Download All of the year in the header; the year switch runs from the person's start year; In the run is a month approved and not yet paid (JBS Praxis, 11/11/2026; payroll §13.1 item 28), so the open question is closed. §2, §6, §10.1, §10.2 and §11 match. Email a Copy moved from the header to the payslip, beside Download PDF, since it is one payslip's.
- 11/11/2026 · TB · ESS gains My Training (`my-training`, #110, M10), added with `npm run new:screen` as an empty screen: staff take their assigned and Library courses there, mark items done, add proof and download their certificates. Its rules, API and §10 rows are `docs/guides/knowledge.md`'s.
- 09/11/2026 · JP · M6 PR 4 built My Payslips' API in `ess.earnings.js` (`docs/guides/payroll.md` Appendix A): §5's seven routes (the list, the summary, one payslip, its PDF, Email a Copy, Download All and Deductions) are built over `payslips.service` with the caller's own employee id, and this module still reads none of payroll's tables. A person's figures are never masked from them. §4's `payslip` row is read through the payslips service, not directly. No screen changed (PR 7); the open question of what In the run means is `docs/guides/payroll.md` §13.3 item 2.
- 09/11/2026 · JP · §3 step 4: the pay day is the 30th unless MyCity sets another (it read "normally the 27th"; `docs/guides/payroll.md` §13.1 item 24). No screen changed.
- 08/11/2026 · JP · Payroll's lines brought into line with the 4 November review and `docs/guides/payroll.md` (M6's single source of truth): §6's simple-payroll bullet, §13's My Payslips visibility settled; §10.2's My Payslips row now says the payslip opens in a modal at every desktop width (JBS Praxis, 08/11/2026; built with M6's PR 7). No screen of ESS changed yet.
- 05/11/2026 · AJ · My Requests (#56) moved from Expenses into ESS, after My Leave (M8 handoff decision 8). Its screen, rules and API are M8's, in `docs/guides/expenses.md`; `app/src/features/ess/index.tsx` renders `features/expenses/MyRequests.tsx`.

- 03/11/2026 · JP · Record Leave, Add Type, Save Type and Send Response are Praxis AI cards (§9;
  `praxis-ai.md` decisions 33 and 39): Record Leave and Save Type after Confirm It's You;
  `LeaveTypeUpdate`'s fields are shared with the card's `LeaveTypeChange`. No screen changed.
- 03/11/2026 · JP · `my_leave.request` asks the first and the last day off when they were not said, after the type (`praxis-ai.md` decision 34), so a leave card is drawn whole. No screen of ESS changed.
- 03/11/2026 · JP · `my_leave.request`'s type matcher is the shared one (`src/shared/ai/named.js`), which also matches the one type whose name holds the word said ("pay" for Leave Without Pay; `praxis-ai.md` §6.11). No screen of ESS changed.
- 03/11/2026 · JP · `ess.ai.js`: My Profile's own edit (`EssProfileUpdate`) is never in the chat, `personal` (`praxis-ai.md` decision 33). No behaviour changed.
- 03/11/2026 · JP · `my_leave.request` matches a type written with or without the word Leave ("Annual Leave" for the type named Annual), which staging showed it missing (`praxis-ai.md` decision 32). No screen of ESS changed.
- 03/11/2026 · JP · `my_leave.request`'s card names its leave type and picks it with Request Leave's own list; a type written by name is matched to an active type; asked for leave without a type, Praxis AI asks which, with the person's types and the days left of each (`praxis-ai.md` §1.4 decision 32). No screen of ESS changed.
- 01/11/2026 · JP · Praxis AI Engine PR5 (`praxis-ai.md` §6.17): `my_profile.get` and `my_leave.list` carry matrix probes (the asker's own record and request returned, an outsider's never), and the leave manifest's `leave.requests`, `leave.approve` and `leave.reject` theirs (a report's request in a line manager's reach, an outsider's never, a card naming it refused); `LeaveApprove` and `LeaveReject` say At most 25 on a card.
- 01/11/2026 · JP · Praxis AI Engine PR4 (`docs/guides/praxis-ai.md` §6.11): the assistant's leave cards, `my_leave.request` (the person's own, Request Leave's service) and, for People, `leave.approve` and `leave.reject` (the requests waiting on them, up to 25 a press, each through the approval's own decide after Confirm It's You; never their own; `leave.service.cardRecords`, `assertCardRequests`, `decideMany`); §9. Nothing on the ESS or People · Leave screens changes.

- 01/11/2026 · JP · §9: `leave.summary`, People's leave counted for the assistant by status, type, person, department or month, with the days taken, booked and waiting (Praxis AI Engine PR3, `docs/guides/praxis-ai.md` §6.13). Nothing on screen changes.
- 27/10/2026 · GE · My Queries' window is 24 hours (§10.1), lateness raises its query through the
  Attendance policy (§3), and who sees a query (§8) matches `queries.md` §6.1.
- 27/10/2026 · AJ · A query's response window is 24 hours, as MyCity's handbook sets it (queries.md §6.2).
- 26/10/2026 · JP · Where it waits, inside a tab (notifications.md §6): People · Leave's chips carry the unread notices about the requests under each status, read as the list reads it, approved as soon as its approval is (`leave.views.js`, `leave.repo.js` `statusesOf`).
- 26/10/2026 · JP · QA OBS-05, checked end to end (tests/integration/leave.test.js): the answer Send Request's message reads, My Requests' Approver, People · Leave's Waiting On, and the approval's route and history (`GET /workflow/instances/:id`) name the same approver on the line manager's stage, on a stage reassigned to a delegate (its history line names who gave it and why), and on a stage a role decides, named Admin Override, where no one person is named and the stage says who everywhere.
- 26/10/2026 · JP · From the QA bug register (Milestone 1). DEF-08: a request past the allowance is marked on the Last Day "32 working days, 19 left" (the days asked for and the days left), for My Leave and Record Leave alike; "More than you have left", five words, was cut by the form to "Check this value". OBS-05: `LeaveRequest.approver_name`, the one person the waiting stage names (null when a role decides it); Send Request's message reads "Sent to <name>", else "Sent to <stage>", else "Leave approved", and My Requests' Approver and People · Leave's Waiting On read the same. §6 and both §10 rows updated; the ESS and People chapters with them.
- 26/10/2026 · JP · From the User Guide audit's screen defects, People · Leave: `?id=` opens the request it names (Need You, ⌘K, a notification); Approve and Reject show only when the approval waits on the reader (`can_decide` from the workflow instance); the Leave Calendar shows waiting leave too and moves between months (`LeaveListQuery.live`); Record Leave offers active staff only and shows a refusal's mark on Employee, and its messages say "they" ("They already have leave on some of those days", "More than they have left"); a leave type's Name is held to 80 characters, its code always has two, and only a duplicate reads Already a type. §5 and §10 updated; the People chapter with it.
- 26/10/2026 · JP · From the User Guide audit's screen defects: My Documents' upload box carries the vault's 15 MB and its types; My Leave's Taken opens the leave taken, Approved Upcoming reads the next booking on its own (`EssLeaveListQuery` takes `from` and `to`) and does nothing with none, and Cancel Request asks first; Change Password says why a refusal with no field failed; Ask for a Code sends one request per choice; the Passkeys list says when this browser cannot add one; a Download My Data refused because People made today's copy says so; §10 My Profile reads as the Edit Profile steps do (Save Changes, Next of Kin Phone is Phone).
- 25/10/2026 · JP · §10: a record opens in a sheet on a phone, never below its list (FRONTEND_FOUNDATION F31, `ListDetail`). People · Leave's request opens in a sheet when tapped, and its first waiting request shows unasked only beside the list on desktop; My Payslips' months open their payslip as a full sheet (they opened nothing before: the list passed a prop it does not take), and from 761 to 1180 px a payslip opens in the dialog. Also Away shows each person's status pill, which never showed.
- 22/10/2026 · TB · ESS · My Performance (#10): a link to the person's own scorecard (the route map's `scorecard` self, `?id=`, from a binding or agreement notice or ⌘K) opens My Scorecard once and leaves the address (`docs/guides/performance.md` §10, §14). §2.
- 22/10/2026 · GE · §9: Praxis AI's "request leave" opens My Leave on `?new=1` (`useNewLink`) with Request Leave filled (`LeaveRequestPrefill`: type, first and last day, note), read from the address and taken out of it as the form opens (`praxis-ai.md` §6.4). Record Leave on People · Leave is never filled this way.
- 22/10/2026 · TB · Performance PR 4: ESS · My Performance (#10) gains My Commitments (`app/src/features/performance/my/MyCommitments.tsx`, `docs/guides/performance.md` §6.11, §10): a card on desktop after My KPIs and Rolls Up To, an icon card on a phone whose sheet holds the list. The rest of the page is unchanged until Performance PR 3. §10.
- 22/10/2026 · TB · My Attendance (#9): the Home Location card shows only while the Attendance policy's Home Location is on (`attendance.md` §1.3); a link carrying `?home=`, from the clock panel's Set Home or the push to set a home, opens Set Home Location while the person has no home approved or waiting. My Profile's Home Address is untouched (H10).
- 21/10/2026 · TB · My Leave (#12), from the 21/10 System Health brief (faults #1 and #2): Request Leave's types show what is left of the First Day's year ("Annual · 12 days left"), crossing New Year is the contract's check and marks the Last Day as it is typed, and a typed day before today is refused at once by the shared date field, which had turned a typed 28/10/2026 into 2020-10-28 (refused as Already Past). §6, §10.
- 21/10/2026 · TB · My Attendance (#9): My Days as a chart labels each day 13/10 (it read 13/10/, with a stray slash), and the shared bar chart leaves off the days that would touch, every few days at an even step, the first and the last always.
- 21/10/2026 · TB · With attendance's PR 2 (`attendance.md` §6.5): Download My Data names a punch whose location could not be proved Unclear, as every screen now does (Location Unclear); My Attendance (#9) reads Location Unclear with its help and a punch's location with its reason, and the clock panel reads the location through the feature's one reader (`app/src/features/attendance/location.ts`).
- 21/10/2026 · TB · Built with attendance's PR 3: My Profile's Work Schedule reads the person's own week (`GET /attendance/me/schedule` beside the profile's `working_week`): each day Working or Off with its hours and place, the company hours when none is set. My Attendance (#9) gains the month's Deductions and Overtime and Give Real Time on a System Clock-Out (`attendance.md` §10).
- 20/10/2026 · TB · Policy Updates (#89) built on `app/src/features/policies/PolicyUpdates.tsx` (every policy that applies to the person: To Acknowledge, All Policies, Waiting On You for an approver), described in `docs/guides/policies.md`; `features/ess/index.tsx` points there.
- 13/10/2026 · AJ · First version, from the 12 October internal workflow meeting, MILESTONES §6.3 and the 13 October demo update.
- 13/10/2026 · AJ · §10: phone layout for the four attendance tabs (icon cards that open the modal), built from LA's page.
- 13/10/2026 · AJ · §6: page footnotes removed from ESS (My Documents, My Queries, My Attendance).
- 14/10/2026 · TB · §10 rewritten to the template's content tiers and phone layout tables, from the demo as rebuilt to the screen conventions (FRONTEND_GUIDE §5, §7, §8): the What You Can Change card, the descriptive page subtitles, the chart caption, the footnotes and the Coming Soon feature list left the screen; support text became help terms on the word it explains; the leave, password and PIN forms and a new Edit Profile form use the form helpers. §2 and §6 now match, §6 gained the facts the removed text carried, §8 says who sees a query, and the ⓘ line in §6 became help terms and the Details row.
- 15/10/2026 · AJ · Five tabs ratified (#87 to #91). All twelve ESS tabs built in `app/` against the mock API, desktop and phone; not wired to the API yet.
- 15/10/2026 · AJ · Screens brought to §10 and the screen conventions: explainer cards and footnotes gone; Edit Profile is a three-step wizard; password, PIN, query response and device forms mark their fields on Submit instead of disabling it; Policy Updates shows the version and its changes as content.
- 15/10/2026 · AJ · Frontend foundation PR 2 (Shell): Self-Service is a place in the phone's bottom bar (F16) and the avatar sits in the phone top bar, opening More (F17); the menu drawer is gone. §2 and §10 rows brought into line; no ESS screen changed.
- 16/10/2026 · TB · Frontend foundation PR 3 (Build kit): every list on these screens is `DataView` (cards on a phone as before, with server sort where the contract allow-lists it), the KPI tiles are `KpiCard` (My Leave's still open only on a phone), the payslip and document previews are `Paper` and `DocumentPreview` (a PDF in the browser's own viewer, with Open in Tab and a Download card where it cannot be shown), and My Record History is the shared `Timeline`. §10 is unchanged.
- 16/10/2026 · TB · My Security runs on the real API (`identity` module; `docs/guides/identity.md`): Password, Signed In with Sign Out per device and Sign Out Others, Recent Sign-Ins, the Clock-In Devices link. Two-step sign-in, passkeys and the PIN left the screen until the security module (the second sign-in PR); §2, §5, §6 and both §10 rows say so. New passwords follow the contract's rule (8 characters with mixed case, a number and a symbol), not 12.
- 16/10/2026 · TB · My Security gains Two-Step Sign-In, the PIN and Passkeys (the `security` module; `docs/guides/identity.md` §3, §6), the Method on Recent Sign-Ins and Confirm It's You past the 15-minute window; the page subtitle goes. §2, §5, §6, §7 and both §10 rows updated.
- 17/10/2026 · TB · My Documents (#14) on the real API (M0, track B): `GET /ess/documents`,
  `/ess/documents/summary` and `POST /ess/documents`, the caller's own records only. The Vault list
  is what is held and what People asked for in one paged list, the five counts come from the server,
  the preview is the chosen document itself, and the hard-coded contract and the "Your vault"
  subtitle are gone. The `ess` module carries its first read manifest; the rest of ESS arrives with
  its milestones.
- 17/10/2026 · TB · My Security follows Settings · Security, built with foundation track C: while a
  role the person holds requires two-step, Two-Step Sign-In has no Turn Off and the server refuses
  one; the person sets it up at sign-in (`docs/guides/identity.md` §3 step 15). §2 updated.
- 17/10/2026 · TB · Leave goes to the line manager, then to Operations & People over 5 days (the leave
  flow of `docs/guides/foundation.md` §6.5, TB 16/10/2026), where §3 and §6 said one step. My Leave's
  Request Leave also opens from ⌘K (`?action=new`), and My Security's Change Password and Set PIN
  (`?action=password`, `?action=pin`).
- 17/10/2026 · AJ · My Leave (#12) and People · Leave (#26) on the real API: the `leave` module (`/api/v1/leave`) and `/ess/leave`, contract `schemas/leave.js`, `1200` and `1290`. Requests in working days, the checks in §6, the approval flow deciding and the request copying its outcome, cancelling, Record Leave approved at once, Also Away, leave types through the API and a staging seed. §2, §4, §5, §6, §9, both §10 tables and §13 updated; People · Leave added to them. The demo's View Calendar is not on My Leave.
- 17/10/2026 · AJ · My Profile (#8) on the real API: `GET /ess/profile`, `PATCH /ess/profile` (through the organisation service; a bank change tells People) and `GET /ess/profile/history`, contract `EssProfile`, `EssProfileUpdate`, `EssWorkDay`. The screen drops the Editable Fields card and the subtitle (§10), shows the organisation's working week until attendance gives each person's own, and keeps initials for the photo. Not built, as they need modules AJ does not own: the photo (§3 step 1), each person's schedule (§3 step 2), Download My Data.
- 17/10/2026 · AJ · Leave types: the four are seeded in `1290` (the team lead's decision, an exception to A26), and People add, change, retire and delete types on People · Leave (Leave Types); a type with leave on record is retired, never deleted. Allowances: People set one person's allowance of a type for a year (`GET`, `PUT /leave/balances`), and the person is told. The staging leave-types seed is gone.
- 17/10/2026 · AJ · Local data: `seeds/build/20_mock_data.js` loads the mock's 25 people, their logins and its leave into a laptop's database through the services (`npm run db:seed -- --build`, with `SEED_PASSWORD` in `.env`), so the real API shows what the mock shows. The roster moved to `app/src/api/mock/data/roster.json`, which the mock and the seed both read. Local and CI only: besides `seed.js`'s three refusals it needs APP_ENV development or test and no SMTP_HOST, and a release does not carry the roster.
- 17/10/2026 · LA · My Attendance (#9) and My Devices (#88) are built on the real API from the attendance guide, which owns them: §10.2 rows now follow its phone layout (cards from the shared list rather than icon cards). Work Location Requests and Policy Updates stay on INTERIM shapes until their API exists (attendance guide §13).
- 17/10/2026 · TB · Header gains the Capabilities row every guide now carries (README §5.2): none, Self-Service is always the person's own.
- 18/10/2026 · AJ · Leave on staging: `seeds/staging/30_leave.js` puts the mock's twelve sample requests (`seeds/staging/leave-sample.json`, kept equal to the mock's by a unit test) on the real staff through the leave service, with the same code as the laptop seed (`seeds/lib/leave-sample.js`). Dates now also move off public holidays. §13: the editable fields are confirmed by the demo (the list in §6). §13: the My Attendance asks are built (`docs/guides/attendance.md`), so that item is closed.
- 18/10/2026 · AJ · My Leave's Leave Calendar (the demo's View Calendar; §13 closed): `GET /ess/leave/calendar`, approved and waiting leave for a month, the reader's own and everyone under them in the reporting tree, everyone for the CEO and Operations & People (the team lead, 18/10/2026). §2, §5 and §10 updated.
- 18/10/2026 · AJ · Edit Profile gains a fourth step, Review: each change as before → after (the account by its last four digits), and a note when the bank changes; the Bank step shows the bank and account on record. The leave calendar and My Attendance pick a month by arrows or directly (a year and its months).
- 19/10/2026 · AJ · The photo (§3 step 1): `employee.photo_document_id` (1170), `organisation.photo` (set and clear through the upload engine as an `avatar`, the `employee_photo` read rule for every colleague, `employee.photo_updated`), `POST` and `DELETE /ess/profile/photo`, `photo_url` on `EssProfile` and on sign-in's `/auth/me`. My Profile's Profile Photo and the shell avatar show it; Community and People lists follow with `photo_url` on their rows (their owners). TB to review the organisation and identity parts. §3, §5, §7 and §10 updated.
- 19/10/2026 · AJ · Photos everywhere a person appears (§3 step 1, §6, §10): `photo_url` on `PersonRef` and on the register row, the org chart node and the worksite list, read through one SQL helper (`shared/db/person.js`, 192 px for lists); the app's `usePhotos` fetches each face once. Download My Data (§3 step 8, §5, §6, §7, §8, §10): `POST /ess/profile/export` and the CEO's `POST /employees/:id/data-export`, one workbook emailed and kept 7 days, once a day; replaces "not built". TB to review the organisation, identity, documents/vault and Home parts, GE the Community parts, LA the attendance, devices and worksites parts.
- 19/10/2026 · LA · Work Location Requests (#87) is built on the real API from the attendance guide, which owns it (§6.11, §10): §10.2 row follows its phone layout. Policy Updates (#89) stays on INTERIM shapes until M9 (attendance guide §13).
- 19/10/2026 · LA · My Attendance (#9) shows the person's field assignments in progress and to come, under Today (attendance guide §6.12, §10); §10.2 row updated.
- 19/10/2026 · LA · My Profile's Work Schedule shows each day's place (Office, Remote or Off, `EssWorkDay.place`), read from attendance's week (attendance guide §6.13): People set a hybrid employee's office days on the employee record's Attendance tab, which is the Attendance setup of §2 and §3 step 2.
- 19/10/2026 · AJ · The photo also reaches the employee record's header in People · Employees and Settings · Users and Roles (`Employee360.photo_url`, `UserRow.photo_url`); the organogram PDF is the one place left with initials.
- 19/10/2026 · TB · My Profile's Edit Profile: Home Address suggests addresses as it is typed (`AddressField` over `GET /maps/search`, `docs/guides/foundation.md` §6.13); a pick fills the address only, and what the person types is kept when nothing matches. §10.1 updated.
- 19/10/2026 · TB · My Documents (#14): View File opens a PDF or a photo full screen in the file viewer shared with Staff Community (`MediaViewer`; Download, and Share on a phone), and the preview beside the list draws a PDF's pages in the app with PDF.js, where the browser's own viewer showed nothing on Android and was blocked by the security policy on staging and production (FRONTEND_FOUNDATION §5, PR 3 question 4). §10 updated.
- 19/10/2026 · TB · Download My Data and Download Their Data download on the device that pressed, never by email (`docs/guides/foundation.md` §6.12, TB's decision; §3 step 8, §5, §6, §7, §10): the request reserves the `data_export` file (its person on `subject_employee_id`, which the vault rule now reads) and answers 202 `ExportFile`; the screen waits and saves it. The same asker pressing again that day gets the same file; anyone else is still refused that day, and a failed file does not count. Kept a day, not seven (`export-cleanup` replaces `data-export-cleanup`); no email on the login is no longer refused. The `data-export` email template is gone.
- 19/10/2026 · TB · Bank details changed takes copies in Settings · Notifications
  (`docs/guides/notifications.md` §6): People may copy it to other roles or people, Payroll say.
- 19/10/2026 · LA · Policy Updates (#89) is built on the real API from the attendance guide, which owns it (§6.15, §10): the newest version in plain sentences with what changed and Acknowledge, and all versions; §2, §10.1 and §10.2 rows follow it.
- 19/10/2026 · AJ · My Security's Clock-In Devices card lists the person's devices (registered and new, not removed: name and platform, status, last clock-in, This Device) from `GET /devices/mine`, with Manage My Devices; the phone tile says how many are registered (the team lead, 19/10/2026). §10 updated.
- 20/10/2026 · TB · My Profile's Home Address is picked, never typed (F27, `docs/guides/addresses.md`): Edit Profile opens it from `home_address_place` with Change and a Details line, sends it only when a new place was picked or its details changed, and the organisation service keeps it through `shared/places` (owner `employee.home_address`). Left out, it stays as it is, as every field here. §5 and §10.1 updated.
- 20/10/2026 · TB · Policy Updates (#89) now serves every company policy and is described in `docs/guides/policies.md` (TB's decisions of 20/10/2026); the attendance guide no longer owns it. My Profile's week becomes the person's work schedule from the record's Work Schedule tab (attendance guide §6.13, its PR 3). The broken link to `attendance-guide.md` points at `docs/guides/attendance.md`.
- 20/10/2026 · TB · Attendance's PR 4 built (attendance guide §6.11, §6.12, §10): Work Location Requests (#87) lists the person's temporary sites with Add Work Site and Withdraw Submission, a site opening by `?site=`, and their old requests under them; New Request is gone. My Attendance (#9) shows their temporary sites in place of Field Assignments (an old assignment still in force stays) and each day's route of check-ins. §2 and §10.2 rows updated.
- 22/10/2026 · TB · Performance PR 1: ESS · My Performance is composed of its parts in `app/src/features/performance/my/` (My Scorecard, My Reviews; My Commitments empty until Performance PR 4) with behaviour unchanged; `ess.js` gains `MyPerformance`, `MyReview`, `MyReviewPage` and `MyReviewListQuery` for Performance PR 3, and `src/modules/ess/ess.performance.js` is laid out empty for it (`docs/guides/performance.md` §5, §12).
- 22/10/2026 · TB · Performance PR 3: ESS · My Performance (#10) is built on the real API (`GET /ess/performance`, the check-in routes and `GET /ess/performance/reviews`, `docs/guides/performance.md` §5, §10): the figures, a banner when the scorecard or the check-in waits, My Scorecard with Agree and Disagree, This Month's Check-In with evidence, Dictate, Tidy With AI and Change Score, Rolls Up To, My Reviews and My PIP; the interim KPI and review shapes are gone. My Commitments joins with Performance PR 4.
- 25/10/2026 · JP · People · Leave opens for a line manager (`manages_people`), as §2 says ("a line manager their team"): the shell and ⌘K showed People's Leave tab only with Settings, so a leave request in Need You landed a line manager on Organogram with no way to decide it (`app/src/shell/access.ts`, `src/shared/search/screens.js`, with tests). My Security's Sign Out Others says why when it is refused. Found while writing the M1 User Guide.
- 19/10/2026 · GE · §5: the ESS queries and sanctions rows name the contract the queries guide wrote (`EssQueryListQuery`, `MyQueryPage`, `QueryResponseCreate`, `MySanctionPage`).
- 19/10/2026 · GE · My Queries (#13) API: `GET /ess/queries` and `POST /ess/queries/:id/response` (`ess.queries.js`, through the queries service, queries guide §3 step 3). The screen stays on INTERIM shapes until the frontend swap; sanctions follow with the sanctions module.
- 19/10/2026 · GE · My Queries · Sanctions API: `GET /ess/sanctions` (`MySanctionPage`), the caller's issued sanctions, through the sanctions service.
- 19/10/2026 · GE · My Queries (#13) on the contract: `GET /ess/queries/summary` (`MyQueriesSummary`) for the three cards; Open shows View Letter and Respond, Archived the outcome, Sanctions opens the letter. The INTERIM MyQuery shapes are gone from `app/src/api/types/ess.ts`.
- 26/10/2026 · GE · My Queries (#13) is one tab with a Queries and Sanctions switch in place of the three cards (meeting 26/10/2026); the response is written in rich text (queries guide §3 step 3). §2, §6, §10.1 and §10.2 rows updated.
