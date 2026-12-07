# Organogram · Engineering Guide

| | |
|---|---|
| Owner | TB |
| Milestone | M1 |
| Backend modules | `organisation` |
| Frontend paths | `app/src/features/organogram/`, `app/src/features/people/` (Organogram and Departments tabs), `app/src/features/ess/index.tsx` (the Org Chart tab's case), `app/src/features/shared/ReportingForm.tsx` (Change Manager, shared with the employee record) |
| Permission key(s) | `people` (builder, departments, manage), `org_chart` (viewer, read for all staff) |
| Capabilities | none; the builder and People · Departments are the `people` grant and the viewer every member of staff |
| Screens (PROGRESS.md rows) | #92 People · Organogram, #91 ESS · Org Chart (ratified 15/10/2026), #103 People · Departments (JBS Praxis, 27/10/2026) |
| Status | Built |
| Last changed | 07/12/2026 |

This guide was written from a brainstorm with the client representative on 13/10/2026. The two
screens it describes are a **proposed addition** to the approved screen inventory (MILESTONES §18,
85 screens, "fixed"), so they are not yet numbered rows in `docs/PROGRESS.md`. Ratifying the
inventory (85 to 87) is a separate, recorded decision; this guide exists first so the shape is
agreed before any of that or any code.

---

## 1 · What it is for

MyCity needs the company reporting structure drawn clearly and beautifully, for two audiences. HR
and Operations (People) build and correct it; every member of staff reads it to see who reports to
whom and where they sit. It is not a new structure: it draws the same `line_manager_id` reporting
tree that already decides who approves whose leave, expenses and tasks, so the picture can never
drift from how the company actually runs.

The **departments** are MyCity's functions, and nothing about them is fixed in code (JBS Praxis,
27/10/2026). People keep them on **People · Departments**: add one, rename it, give it a head, move
people into it, merge it into another, retire it or delete one never used. Every screen reads the
same rows: the Department on a person's record and card, the department filters, the audiences of
announcements and policies, and Performance, where each department in use is a function with its own
quarter plan and its head sets its objectives (`docs/guides/performance.md` §6.3). A head's rights and
the reporting lines follow the head, so setting a head is one step, not three (§6).

## 2 · Screens affected

| Screen / tab (slug) | Where | Who sees it | What it shows | What a person can do there |
|---|---|---|---|---|
| People · Organogram (`organogram`) | staff app | HR, Operations (People), CEO and management | The whole company tree with HR-rich node cards, solid and dotted reporting lines, and vacant seats | Search, collapse and expand branches, drag a card onto a new manager to reassign (desktop), open a person's sheet and Change Manager from it (both shells), set a dotted-line manager, add or edit a vacant seat, Download PDF (emailed) |
| ESS · Org Chart (`org-chart`) | staff app | every employee, HR included | The same whole company tree, read only, with the standard node card | Search, collapse and expand, open a person's sheet and Send Message from it, Download PDF (downloaded on the device). No editing, no restricted fields |
| Recruitment · Vacancies (`vacancies`) | staff app | HR, hiring managers | A "suggested vacancies" list, each built from a vacant seat (role title, department, reporting line) | Turn a suggestion into a real vacancy |
| People · Employees (`employees`) | staff app | HR, Operations | The employee edit form carries the line manager picker and the Department | Changing a line manager here is what moves the chart; the organogram reflects it. A new Department moves the person as People · Departments does (§6), and Move To Department moves the rows picked |
| People · Departments (`departments`) | staff app | Whoever opens People · Employees (`people` view with Settings, or the CEO): People, Operations, management, the admins | Every department: its code, head (a person, or an open role and who acts for it), people, open roles and status; a department's people with who each reports to | Add Department, Edit Department, Set Head, Add People, Move To (one person), Merge Department, Retire Department, Restore Department, Delete Department, by grant (§8) |
| Settings · Users (`users`) | staff app | `settings` view | A head's login holds Head of Department while they head (§6) | Nothing new: Save Roles as before; the role comes back while they still head |
| Performance (every tab) | staff app | as Performance | The Function filters and New Objective's Function list the departments in use; a function's head is the department's | Nothing new here: a head set on People · Departments acts at once (`docs/guides/performance.md` §6.3) |

## 3 · How the screens relate

The organogram reads one tree and nobody keeps a second copy.

- HR changes a reporting line, either by **dragging a card** on People · Organogram or by editing
  the **line manager** on People · Employees. Both go through the same write (see §5), emit
  `employee.reporting_line_changed`, and the chart re-reads. There is no separate "save the chart"
  step.
- A **vacant seat** on the organogram surfaces in **Recruitment · Vacancies** as a suggested
  vacancy. HR turns a suggestion into a real vacancy there; nothing is auto-created.
- The read-only **ESS · Org Chart** renders the same tree for every employee, through the
  `org_chart` read capability, with the standard card and no restricted fields.
- A card opens the **person's sheet** on both pages. Send Message opens a direct message with them
  in **Community** (`/community?tab=direct-messages&to=<employee_id>`); Open Record opens their
  record on **People · Employees**, for those who may open it; Change Manager is the same reporting
  line form the record uses, and the same write as a drag (§5). On your own card, My Profile opens
  **ESS · My Profile**.
- **Download PDF** lays the whole chart out and queues it for the pdf-render job, which draws it
  as a PDF; the screen waits for it and saves it on the device that pressed (§5, §7). Nothing is
  emailed (`docs/guides/foundation.md` §6.12).
- **People · Departments** keeps the `department` rows every other screen reads by id, so a rename
  shows everywhere at once and breaks nothing. A department's record lists its people; **Set Head**,
  **Add People** and **Move To** make the same writes the employee record and the organogram make:
  the department on the record, and the reporting line through the same reporting write a drag
  makes (§5), each audited on the person's History. A department found with ⌘K opens here with its
  record open (`?id=`).
- **Set Head** decides who sets the function's goals on **Performance**: the head, or whoever acts
  for an open head role, gets Head of Department on **Settings · Users** while they head (§6), and the
  reporting lines follow them. **Merge Department**, **Retire Department** and **Delete Department**
  close one; its goals, KPIs and scorecards stay with it for the quarters they belong to.
- **People · Employees** also carries each employee's attendance setup (owned by the attendance
  guide, `docs/MyCity-ERP-Documents/attendance-guide.md`). A change of work arrangement applies
  from the employee's next punch; opening a registered home address, changing an arrangement and
  changing a home are each written to the audit log, and a replaced home is kept in history, never
  overwritten.

## 4 · Data

| Table | Key columns | Notes |
|---|---|---|
| `employee` | `line_manager_id` (self-FK, nullable for the CEO), `dotted_manager_id` (self-FK, nullable), `department_id` | `line_manager_id` already exists in the contract (`organisation.js`). `dotted_manager_id` is the net-new column for the matrix (full matrix in v1) |
| `department` | `id`, `name`, `code`, `active`, `head_employee_id` or `head_seat_id` (2100), `merged_into_department_id` (2600) | Department name is the node chip. A department's head is a person or a vacant seat, never both; while the seat is vacant the person above it acts (`organisation.headOf()`, `docs/guides/performance.md` §6.20). One level: `parent_department_id` (0040) is not used (JBS Praxis, 27/10/2026). Names, codes and heads are set on People · Departments; the staff loader gave MyCity's five theirs once, on a database without them (`seeds/staff/nomenclature.json`, `docs/guides/foundation.md` §6.1). A merged department names the one it went into |
| `user_role` (0020, altered 2600) | `from_headship` | True on a Head of Department role the system gave because the person heads a department or acts for its open head role (§6); only such a row is taken back when they stop. A role given by hand is false |
| `org_seat` (vacant seat) | `title`, `department_id`, `line_manager_id` or `line_manager_seat_id`, `status` (vacant, filled, closed), `filled_by_employee_id` | A seat with no employee. A vacant seat can carry reports: an employee whose manager's post is empty points at it through `employee.line_manager_seat_id` (or `dotted_manager_seat_id` for a dotted line), never at both a person and a seat. Modelled so the line never breaks when a role is unfilled |

Migration file: `migrations/0110_employee_profile.sql` (M0) adds `dotted_manager_id`, the two seat
links and `org_seat`. The reporting-line foundation itself is M0; `migrations/0300_employee_register.sql`
adds archiving, so a record that leaves the tree keeps its history.

**On the wire** the two kinds of node are one shape (`OrgNode`): `node_id` with `node_kind`
("employee" or "seat"), the name and post, the department, `manager_node_id`,
`dotted_manager_node_id` and `dotted_line_to` (the dotted manager's name, ready to draw), and
`heads`: each department in use the node heads or acts for (`department_id`, `name`, `code`,
`acting`) with its Head mark's words (`mark`, §6). A manager who is no longer an active node
(archived, or left) is dropped from the line, so their former reports show as roots the builder
flags rather than vanishing (§11).

**Who heads a department** (TB, 22/10/2026). `GET /api/v1/departments` gives each department its
`head` (a person, the person in a filled head seat, or the vacant seat, as a `ManagerRef`) and its
`acting_head` (the person who acts: the head, or the first person above a vacant head seat, through
any vacant seats between). `PATCH /api/v1/departments/:id` sets `head_employee_id` or `head_seat_id`;
naming one clears the other. People · Departments sets them (JBS Praxis, 27/10/2026), and the
reporting lines and the head's role follow (§6).

**Who answers for an empty seat** (TB, 19/10/2026). The view `employee_effective_manager`
(`migrations/1160_employee_effective_manager.sql`) gives every employee the person they answer to:
their line manager, or, when they report to a vacant seat, the first person above that seat,
through any vacant seats between. Since `migrations/1161_effective_manager_skips_leavers.sql`
(JBS Praxis, 24/11/2026) it also passes over a line manager who no longer works here (archived,
left or suspended) to the next active manager above them, however many have gone. Approvals, team
scope and the notifications that follow team scope read it (§6); the chart still draws the seat,
because the seat is the true line.

## 5 · API

| Method and path | Contract | Permission · scope | Paged | Notes |
|---|---|---|---|---|
| `GET /api/v1/org-chart?view=builder\|viewer` | `OrgChartQuery` to `OrgChartTree` | `ess` view (every member of staff) | no, bounded | The whole company: a node is a person or a vacant seat (`node_id`, `node_kind`), the solid line above it is `manager_node_id` and the dotted one `dotted_manager_node_id`. `view=builder` adds the since and arrangement line; nothing restricted is in the payload for anybody |
| `PATCH /api/v1/employees/:id/line-manager` | `EmployeeReportingUpdate` | `people` edit · team/all | n/a | Sets `line_manager_id` **or** `line_manager_seat_id`, and the dotted one beside it. A loop (through people or vacant seats), reporting to oneself, and naming both a person and a seat are each refused. `REPORTING_LOOP` and `REPORTS_TO_SELF` are never recorded on System Health: the pickers offer every active person and leave both rules to the server (JBS Praxis, 24/11/2026) |
| `GET /api/v1/org-seats`, `POST /api/v1/org-seats`, `PATCH /api/v1/org-seats/:id` | `OrgSeat*` | `people` view, create, edit | list at 25 | The seats themselves: Add Role on the builder, and the seat a sheet's VACANT row becomes. A seat placed under one of its own reports is refused as a loop. Close Role is `status: closed`, refused with 409 `SEAT_HAS_REPORTS` ("1 person reports here.") while a person's solid or dotted line or an open role points at it, and `SEAT_HEADS_DEPARTMENT` while it is a department's head role (§6) |
| `POST /api/v1/org-chart/exports` | `OrgChartExportRequest` to `ExportFile` (documents) | `ess` view (every member of staff) | n/a | Download PDF: reads and lays out the whole chart, in the view asked for, queues it through `documents.generate` and answers 202 with the file pending. The pdf-render job draws it; the screen waits on `GET /exports/:id` and downloads it (§6, §7). It takes `view`, as the read does, because the file holds nothing the read does not |
| `GET /api/v1/departments` | `DepartmentListQuery` to `DepartmentPage` | `people` view | yes, 25 | `q` (name or code), `active`; sort `name`, `headcount`, `created_at`. Each department: `code`, `head` and `acting_head`, `headcount` (people working now), `open_roles`, `active`, `merged_into`, and `can_delete` (nothing has ever used it) |
| `GET /api/v1/departments/:id` | `Department` | `people` view | n/a | One department, for a link (`?id=`) |
| `POST /api/v1/departments` | `DepartmentCreate` to `Department` | `people` create | n/a | Add Department: `name`, `code` (2 to 10 letters; made from the name when left out) and an optional head, which applies §6 as Set Head does |
| `PATCH /api/v1/departments/:id` | `DepartmentUpdate` to `Department` | `people` edit | n/a | Edit Department (`name`, `code`); Set Head (`head_employee_id` or `head_seat_id`; naming one clears the other, both null for none), which moves lines and the head's role (§6); Retire (`active: false`, only when empty) and Restore (`active: true`) |
| `POST /api/v1/departments/:id/people` | `DepartmentPeopleMove` to `Department` | `people` edit | n/a | Add People and Move To: `employee_ids`, 1 to 25 a press, each moved and their line set as §6 says, in one transaction |
| `POST /api/v1/departments/:id/merge` | `DepartmentMerge` to `Department` | `people` edit | n/a | Merge Department into `into_department_id` (another in use): its people and open roles move as Add People moves them, and it retires, marked merged; answers the department it went into |
| `DELETE /api/v1/departments/:id` | `no_content` | `people` delete | n/a | Delete Department, only while `can_delete`; otherwise 409 `DEPARTMENT_IN_USE` |

A drag on the chart and Change Manager in a person's sheet call the same employee write a form
would. Download PDF is drawn on the server, never in the browser: the request queues it through
`documents.generate` and the pdf-render job draws it with the shared PDF service, as every generated
document is (BACKEND_STRUCTURE §5.5).
**Paging:** a tree must load whole to draw, so the org-chart read is the one bounded read in the
module: `completeQuery()` with a ceiling of **2,000 nodes** and the `// pagination:complete` marker
(BACKEND_STRUCTURE §16.3, `docs/guides/foundation.md` §6.6). Past the ceiling it fails loudly rather
than drawing part of a tree as if it were whole. Settled 17/10/2026; the lazy-load-children scheme
stays off the table until MyCity is near that size.

## 6 · Rules and calculations

- The tree is built from `line_manager_id`. The root is the single employee with no line manager
  (the CEO). Exactly one root is expected. The CEO is always the top: the chart draws the CEO's
  tree first and opens centred on it, and a phone starts there.
- A reporting line may **not** form a cycle (A reports to B who reports to A), directly or through
  a vacant seat. The write rejects a change that would create one, on a person and on a seat.
- `dotted_manager_id` is an optional second relationship. It is drawn as a dashed connector or a
  "Dotted line: <manager>" tag, never as the primary line, and it does not affect permission scope:
  approvals of leave, expenses and tasks follow the solid line only (§1).
- Departments are data (`department` rows, §4): adding or renaming one is a setting, never a code
  change. The rules for them are §6.1.
- A **vacant seat** is a node with a role and department but no employee. It may have reports. It
  carries no person data and never shows a card field that implies one. While it is empty, the
  first person above it answers for its reports: their leave, expenses and tasks go to that person
  for approval, and they are in that person's team scope. Only a seat with nobody above it leaves
  them to the CEO (TB, 19/10/2026; `employee_effective_manager`, §4).
- A **line manager who has left** (archived, left or suspended) is passed over the same way: until
  their reports are given a new line manager (Change Manager, or a drag on the chart), the next
  active manager above them approves their leave, expenses and every other line-manager stage, and
  has them in team scope; with nobody active above, the CEO does (JBS Praxis, 24/11/2026; QA BG-005;
  `employee_effective_manager`, §4). A request already waiting on a leaver when they leave keeps its
  approver; Operations & People reassign it (`docs/guides/foundation.md` §6.5).
- A vacant seat is **filled** by a hire (`organisation.fillSeat`, called by Recruitment's
  `vacancies.hiredIn` when M5's onboarding completes for a vacancy made from the seat;
  `recruitment.md` §6.1, Q-TB8, 06/11/2026). In the caller's transaction: the seat is marked filled by
  the person from today (`status` filled, `filled_by_employee_id`, `filled_on`) and leaves the chart,
  where the person stands in its place; the person moves to the seat's department and reports where the
  seat reported; everyone whose solid or dotted line pointed at the seat, and every open role under it,
  now reports to the person; a head seat's department is then headed through its person
  (`syncHeadRoles`). Each line moves through the reporting write, so it is audited and team scope
  follows. Only a vacant seat is filled (`SEAT_NOT_VACANT`, 409, otherwise).
- A vacant seat is **closed** with Close Role (a role added by mistake, or no longer wanted; QA
  BG-041, 25/11/2026): it leaves the chart and the structure's counts and is never filled. It
  closes only while nobody answers to it (no person's solid or dotted line and no open role under
  it, `SEAT_HAS_REPORTS`) and while it heads no department in use (`SEAT_HEADS_DEPARTMENT`), so no
  line is left pointing at a role that is gone; the reports are given another line first. A
  reverted staff import closes the seats it made, lines and all, because it undoes those lines
  itself. A filled seat is never closed (`SEAT_FILLED`): the person is archived instead.
- The viewer shows the **whole company**. The builder shows the whole company with edit affordances.
- Restricted fields (`bank_name`, `account_number`, `gross_monthly`, the tax and pension numbers, per BACKEND_STRUCTURE §9.4)
  and phone are never rendered on any organogram card, in either page, in a person's sheet or in
  the PDF.
- **Team size.** A card with reports says how many report to it directly and in all, every place
  below it counted, people and open roles alike, as the tree draws them: "3 direct · 13 in all", or
  "7 direct" when nobody is further down.
- **The Head mark** (JBS Praxis, 27/10/2026). Each department in use marks its head's card, as
  People · Departments names them (§4, §6.1): **Head** on the person who heads it (named, or in its
  filled head seat) or on its open head role, and **Acting Head** on the first person above an open
  head role (`organisation.headOf`). A mark for a department that is not the card's own adds its
  code: *Acting Head · PG*. A card carries one mark per department, its own first; the CEO's card
  carries Head for General Management like anyone's. The read works the marks out (`OrgNode.heads`),
  so the cards, the phone and the PDF say the same words, and a head set on People · Departments
  shows at the next read.
- **The PDF** (Download PDF) is the whole tree as the person asking may read it, laid out from the
  same read when they ask, in the view they asked for: the same cards (initials, name, title, department
  chip and Head mark, the since and arrangement line on the builder's, a dotted-line tag) and the same solid
  lines as the desktop tree, the CEO's tree first, then any other card at the top. One change keeps
  it near A3 proportions: a manager with five or more reports, none of whom has reports of their
  own, has them in two columns down a line from their card instead of in one wide row. It is one
  page sized to the chart, so it stays sharp when a phone zooms in and a printer fits it to the
  sheet; a chart wider or taller than 4,900 mm is drawn smaller to stay inside a PDF page. Under the
  letterhead it carries the seat count and the legend. It is a file for the person asking, opened by
  them and the CEO alone, kept in the vault a day and never locked (an export,
  `docs/guides/foundation.md` §6.12); it carries no number.

### 6.1 Departments (JBS Praxis, 27/10/2026)

Decided with JBS Praxis on 27/10/2026 (four answers): a head gets a head's rights with no second
step; reporting lines always follow the head; departments are one level; a department closes by
merge, retire or delete.

- **One level.** A department is a function (`docs/guides/performance.md` P4): every department in
  use is one on Performance, with its own quarter plan. Teams inside a department are its reporting
  lines, drawn on the Organogram.
- **Name and code.** A name is used by one department only, case and punctuation aside
  (`DEPARTMENT_EXISTS` on `name`). A code is 2 to 10 letters, upper case, used once
  (`DEPARTMENT_CODE` on `code`); Add Department offers the name's initials. The code starts the
  codes of the function's objectives, key results and KPIs (`BM-O1`, performance.md G1); each keeps
  the code it was given, so a new code names only what is set after it.
- **The head** is someone who works here now (`MANAGER_NOT_FOUND` on `head_employee_id` otherwise),
  or an open role of this department (`SEAT_NOT_FOUND` on `head_seat_id` otherwise), whose acting
  head is the first person above it. One person may head more than one department. A department may
  have none; Performance then leaves its goals to the CEO and Operations & People.
- **Reporting lines follow the head.** When the head of a department changes from one (the old
  head) to another (the new head), in this order:
  1. The new head, when they work in another department and head none, moves into this one.
  2. The new head takes the old head's place: they report to whoever the old head reported to (an
     open role's own line, for an open head role). When the old head had nobody above them (the CEO),
     or nobody was head, or the new head heads another department too, the new head keeps their own
     line.
  3. Everyone in the department who reported to the old head, people and open roles, reports to the
     new head.
  4. The old head, while they still work in the department, reports to the new head.

  Clearing the head (none) moves no line. The CEO's own line never changes.
- **Moving people in** (Add People, Move To, Move To Department on People · Employees, a new
  Department on Edit Record): each person joins the department and reports to its head (the person,
  or the open head role), unless they are its head, it has none, or their manager already works in
  it or moves in with them. So a team moved together keeps its lines, and one person moved on their
  own reports to the head. A head who moves keeps heading their department until Set Head changes it.
  The importer and the deploy loader set lines from their sheet, never by this rule.
- **Every line change is the reporting write** (`setReportingLine`, §5): audited on the person's
  History with the reason (*Head of Branding & Marketing changed*, *Moved to Partnership & Growth*),
  `employee.reporting_line_changed`, approvals and team scope at once. A change that would make a
  loop is left as it was and the rest is saved.
- **Rights follow the head.** Whoever heads a department in use, or acts for its open head role,
  holds Head of Department (`head_of_department`) while they do, unless they are the CEO or a role
  they hold already lets them set a function's goals (`goals.function`: Management, Operations &
  People, the Implementation Team). The system gives that role (`user_role.from_headship`) and takes
  back only a role it gave, once they head nothing; a role given by hand stays. It is worked out
  again in the same transaction as every write that can move a head (a department's head, active or
  merge; an open role's line or status; an archive or restore), when a login is made (Invite User)
  or its roles saved (Settings · Users), and on each deploy. Someone with no login gets it with their
  login.
- **A head's reach is their reporting line** (JBS Praxis, 27/10/2026, asked twice to be sure): the
  role's `team` scope, as every manager's, never "everyone in the department". Someone in a
  department whose manager works elsewhere is that manager's to see and approve; moves and head
  changes already put a department's people under its head, so this happens only where People set
  such a line on purpose.
- **Merge Department** moves every person still on the books (not archived) and every role not closed
  into the department picked, as Add People moves them: the old head and anyone whose manager stays
  behind report to its head, and teams keep their lines. Then the department retires with no head,
  marked merged into it (`merged_into`). Its plans, objectives, KPIs and scorecards stay with it for
  their quarters (performance.md §11). Merging into itself or into a retired department is refused
  (`DEPARTMENT_MERGE`, `DEPARTMENT_NOT_FOUND`).
- **Retire Department** only when nobody works in it and it has no open roles (409
  `DEPARTMENT_NOT_EMPTY`, naming how many: Merge Department moves them). It clears the head, and the
  head's role with it. A retired department leaves every picker and Performance's functions; its
  history stays. **Restore Department** brings it back with no head.
- **Delete Department** only for one nothing names: no person (archived ones included), open or
  closed role, plan, objective, KPI, scorecard, goal, channel, policy, vacancy, offer, expense,
  announcement or department merged into it, and not merged away itself (`can_delete`, worked out from
  every foreign key to `department`, so a table added later counts). Otherwise 409
  `DEPARTMENT_IN_USE`, with Retire as the way.

## 7 · Events, jobs and notifications

| Event / job | When | Does |
|---|---|---|
| `employee.reporting_line_changed` | after a line manager or dotted manager change commits, a head's reporting lines and a move's included (§6.1) | outbox: the chart re-reads; permission scope caches that derive from the tree are refreshed |
| `department.created`, `department.updated` | Add Department; Edit Department, Set Head, Retire and Restore (before and after) | the audit line; the lines a head change moves are each `employee.reporting_line_changed`, which refreshes team scope |
| `department.people_moved` | Add People, Move To, Move To Department (one per press: who, from where) | the audit line; each person's own `employee.updated` and line change are written too |
| `department.merged`, `department.deleted` | Merge Department (the department and where it went), Delete Department | the audit line |
| `access.roles_set` | the Head of Department role given or taken with a head (§6.1) | as for Save Roles: the grants cache of that login is cleared in the same write |
| `org_seat.filled` | a hire fills a vacant seat (§6) | outbox: team scope caches are refreshed; the lines it moves are each `employee.reporting_line_changed` |
| `vacancy.suggested_from_seat` | when HR sends a vacant seat to Recruitment | outbox: creates a suggested-vacancy entry on Recruitment · Vacancies |
| `org_chart.export_requested` | Download PDF | the audit line, written with the PDF's document in the request: the tree read and laid out (§6) and queued through `documents.generate` as doc type `org_chart` (template `templates/documents/org-chart.html`, no number); `document.render_requested` sends it to the pdf-render job |
| `document.generated`, `document.render_failed`, doc type `org_chart` | the PDF is drawn, or the render job gave up | no handler: the screen waiting on `GET /exports/:id` reads it done and downloads it, or reads it failed and says so; nothing is emailed and nobody is notified |
| `export-cleanup` (scheduler, hourly) | a PDF is a day old | removed from the vault (`docs/guides/foundation.md` §6.12) |

## 8 · Permissions and visibility by role

| Role | Sees | Can do |
|---|---|---|
| Employee (any non-HR) | The whole company tree, read only, standard card | Search, expand, collapse, zoom, export. No edit, no restricted fields |
| HR / Operations (People) | The whole tree, HR-rich card | Build and correct the tree: drag to reassign, set dotted lines, add and edit vacant seats, send a seat to Recruitment, export |
| CEO / management | The whole tree | Read. Edit only with the `people` capability |

**People · Departments** shows to whoever opens People · Employees (the tab rule, `shell/access.ts`)
and follows the `people` grant: `view` reads the departments and their people (each person in the
reader's record scope; the counts are everyone's); `create` adds a department; `edit` changes one,
sets its head, moves people, merges, retires and restores; `delete` deletes one never used. A change
needs the grant over everyone (`all`), since a head change or a merge moves lines beyond any team
(403 `FORBIDDEN` otherwise). Operations & People, the Implementation Team and the CEO hold all four by
default; Management all but `delete`.

Restricted fields: never on an organogram card for anyone. Salary, bank and phone live on the
employee 360 and ESS · My Profile under their own rules, not here.

**A person's sheet** follows the grants, never a role's name, on both pages: Send Message for
everyone (not on your own card, which has My Profile instead); Open Record for whoever may open
People · Employees (`people` view with the Employees tab: People, management, the admins, the
Implementation Team and the CEO); Change Manager for `people` edit, never on the CEO's card. Every
member of staff may Download PDF (`ess` view, as the read).

**The Implementation Team** (the build account) holds every module and action over everything,
every capability and every field until handover, and training runs from it (TB, 19/10/2026;
`docs/guides/identity.md` §8). So it sees and does everything on both pages.

## 9 · AI and search

- **AI reads** (`organisation.ai.js`): "who reports to whom", "who reports to X", "how many people
  in <department>", "which roles are vacant". Read only, reading the same tree, in pages of 25.
  `employees.list` gives each row `employment_status`, the words People's screens show (Active,
  On Probation, Suspended, Left, Archived, from the status and the two probation dates:
  `organisation.service.employmentStatusOf`, as `status.ts` draws the pill), so the assistant never
  calls someone on probation Active (QA BG-047, 25/11/2026).
- **AI actions** (`organisation.ai.js` with `organisation.cards.js`, `docs/guides/praxis-ai.md`
  §6.11, decisions 33 and 36): the forms of People · Employees, Departments and the Organogram as
  cards the person confirms, one press each, each through the function the screen's own button
  reaches, in its own transaction as the controller runs it, under the route's own rules. **Add
  Employee** (`employees.add`, `people` create): `EmployeeAdd` with the work record alone (names,
  work email and phone, job, department, line manager, worksite, start date, engagement, pattern,
  contract end, confirmation due), every field the record needs asked first; never birth date,
  gender, next of kin, home, personal email, bank or pay, which stay on the record (JBS Praxis,
  03/11/2026); no field the reader's role hides. **Save Record** (`employees.edit`, `people` edit):
  `EmployeeChange`, Edit Record's work record with the person, only what changes, in the reader's
  scope, a new department moving the person's line as §6.1 does. **Save Line**
  (`employees.reporting`): `EmployeeReportingChange`, a person on each line (a vacant seat is
  picked here, on the Organogram) and the reason. **Add Department** and **Save Department**
  (`departments.create`, `departments.edit`): the name, code, description and head (a person),
  retire and restore, with the grant over everyone as the controller asks. **Add Role** and **Save
  Role** (`seats.create`, `seats.edit`): an open role's title, department and the person it reports
  to, closed with `status` (refused while anyone reports to it or it heads a department, as Close
  Role is, §6). A department, a worksite and a role written by name are matched among
  those in use; people are picked from People's register.
- **AI summary** (`organisation.ai.js`, `docs/guides/praxis-ai.md` §6.13): `employees.summary`
  (`people` view, the caller's scope; `EmployeeSummaryQuery`: the register's filters and `by`
  department, status, work pattern, employment type, manager or confirmation): people, active,
  confirmed, on probation, confirmation due within 30 days or overdue, contracts ending within 30
  days, no line manager, departments; by department and status always, then by the dimension asked
  (managers 20, the confirmation bands). One SQL over the register (`organisation.repo.aiSummary`),
  figures never rows.
- **AI summary of the structure** (`organisation.ai.js`; `praxis-ai.md` §6.13, People, performance
  and queries; Appendix B PR 7, built 13/11/2026): `seats.summary` (`people` view, the whole
  structure as `seats.list` reads it; `SeatSummaryQuery`: a department, `by` department or status):
  roles open and filled (closed ones apart), by department stacked Filled and Open, by status, the
  people reporting to an open role and the departments with an acting head (their head role open,
  §6). One SQL (`organisation.repo.aiSeats`), figures never rows; `seats.list` names it.
- **AI routes**: "show me the org chart" opens ESS · Org Chart (or People · Organogram for HR),
  optionally focused on a named person; "add an employee" opens People · Employees on
  `new=1` (`useNewLink`), Add Employee filled with the names and the job the person gave
  (`organisation.EmployeePrefill`: names, job title, department, start date, employment type,
  work pattern, contract end; never the phone, email, pay, bank or personal details, since an
  address is kept in the browser's history; `docs/guides/praxis-ai.md` §6.4).
- **Search** (`organisation.search.js`): a person by name, role, staff number, work email or work
  phone reaches their record; the phone is matched however it is typed (0803 123 4567, +234 803...,
  the last four digits) or the name they go by. An open seat is found by its title or department and
  opens the Organogram focused on it (`?id=` the seat: the phone focuses it, the desktop tree marks it).
  Words people use include "org chart", "organogram", "structure", "who is my manager", "reporting line".
- **Departments**: a department in use is found by its name or code and opens on People · Departments
  with its record open (`?id=`); the screen is found as "departments", "functions", "teams", "units",
  "heads of department". ⌘K's Add Department opens its form for those with `people` create. The AI
  reads the departments with their heads and counts (`departments.list`), a page at a time, and
  sends "add a department" or "change a department's head" to People · Departments.

## 10 · On screen and mobile

What each screen shows open, what sits behind help, and how it is laid out on a phone
(FRONTEND_GUIDE §5, §7). **§3 and §6 are for engineers: nothing in them reaches a screen unless it
is listed here as tier 1 or tier 2.** Tier 3 (how the system works, why it was built this way,
reassurance nobody asked for) is never on a screen; say where it lives instead (this guide, the
manual, the AI assistant). Both tables are read by `scripts/check/guides.js`.

### 10.1 Content tiers

| Screen | Open (tier 1) | Behind help (tier 2) | Not on screen (tier 3), lives in |
|---|---|---|---|
| People · Organogram (`organogram`) | Organogram; the seat count on desktop (12 seats · 11 filled · 1 open); Search, Expand All, Download PDF, Add Role; a line above the tree when more than one person or role sits at the top; the legend (Reporting Line, Dotted Line, CEO, Vacant Seat); the whole tree. Each node card carries initials, name, title, the department chip with its Head mark beside it where the card heads a department (Head, Acting Head, with the department's code when it is not the card's own, §6), the since and arrangement line, a dotted-line tag where set, and Create Vacancy and Edit Role on a vacant seat (Edit Role is the role's title, department and who it reports to, which is how a seat the sheet left at the top gets its line, with Close Role in its footer: asked first, Close Role or Cancel, toast "<role> closed"; while anyone reports to it, "Move its reports first" and nothing is asked); an open head role carries Head under its Vacant line. Node text is data. A person's card opens their sheet (Profile): initials, name and title; Department, Head Of (the departments they head, "(acting)" after one they act for), Reports To, Dotted Line and Team; Send Message, Open Record and Change Manager as §8 allows. Download PDF is busy while the PDF is drawn, then saves it on this device: "PDF downloaded" | Help term on the legend's Reporting Line: "Drag a card onto a new manager to change its reporting line." Help term on Dotted Line: "A second manager for matrix work. It does not change who approves leave, expenses or tasks." The sheet's Dotted Line label carries the same help term | That a drag is the same employee write as the form and is audited: §3, §5. That a vacant seat becomes a suggested vacancy in Recruitment: §3. That salary, bank details and phone never show on a card: §6, §8. Who carries a Head mark (a filled head seat, the first person above an open head role): §6. The subtitle "The live reporting structure … drag a card to reassign" and the footnote paragraph under the tree are removed |
| ESS · Org Chart (`org-chart`) | Org Chart; the seat count on desktop; Search, Download PDF; the legend; the whole tree with the standard node card (no since and arrangement line; "Open role" on a vacant seat) and the Head marks as on the builder. A person's card opens their sheet (Profile): initials, name and title; Department, Head Of, Reports To, Dotted Line and Team; Send Message, or My Profile on your own card; Open Record (`people` view with Employees) and Change Manager (`people` edit) for those who hold them, as §8 says | Help term on the legend's Dotted Line, the same text as the builder, and on the sheet's Dotted Line label | "Read only", "Every employee sees the whole company here" and the restricted fields never shown: §6, §8. "On a phone this becomes a focus view": §10.2. That the PDF is drawn on the server and emailed: §5, §7. The subtitle "Who reports to whom across MyCity · read only" and the footnote paragraph are removed |
| Recruitment · Vacancies (`vacancies`) | Not in the demo yet. The suggested vacancies list: role title, department, reporting line; Create Vacancy | None | That nothing is auto-created from a seat, and the hand-off event: §3, §7 |
| People · Employees (`employees`) | Employees; the staff and department count on desktop; Import Staff, Add Employee; Headcount, Confirmed, On Probation, Attrition 90 Days; the count per work pattern; All Employees (employee and job title, number, department, Line Manager, Work Pattern, Status, Login, View Record), 25 a page, sorted by the server; for `people` edit a tick on each row and, once rows are picked, Move To Department (Move People: Department, Move People); Headcount by Department; Needs a Decision (Probation Ending opens the probation reviews on Performance · Reviews, `?kind=probation`, where each is confirmed or extended; Contracts Ending opens the list on Contract, Ending in 30 Days, `?contract=ending`); the Contract filter (Any Contract, Ending in 30 Days). A row opens the record: Profile, Job, Work Schedule, Reporting Line, Login, History, with Edit Record, Archive Record, Send Invite and Change Manager (`docs/guides/foundation.md` §10) | Help term on Invited: what an invited login is. On the record, a masked field shows Restricted behind a help term naming who may see it, and Dotted line carries the matrix help term | "Select a row for details and actions": the rows carry View Record. "A department is a setting, not a code change": §6. That a person moved reports to the new head: §6.1, the manual. Attendance Today, the attendance and location modal and the home-address banner: they return with the attendance routes (attendance guide §1, §3) |
| People · Departments (`departments`) | Departments; on desktop the count in use and retired (5 in use · 1 retired); Add Department (`people` create); Search (Name or code); the chips In Use, Retired, All; All Departments (Department with its code, Head, People, Open Roles, Status), 25 a page, sorted by the server. A department opens its record: its name and status pill (In Use, Retired, Merged); Code, Head (a person, or the open role marked open), Acting Head (who acts for an open head role), People, Open Roles, Merged Into; its People, 25 a page (Employee and job title, Reports To), a person opening their record, each with Move To on desktop for `people` edit; Set Head, Add People and Edit Department (`people` edit), and behind More Actions Merge Department and Retire Department (`people` edit) and Delete Department (`people` delete, only one nothing names); Restore Department on a retired one. Set Head: Head Is (A Person, An Open Role, Nobody), Head or Open Role, Set Head. Add Department: Name, Code (offered from the name), Head, Add Department. Edit Department: Name, Code, Save Department. Add People: People, Add People. Move To and Move To Department: Department, Move Person or Move People. Merge Department: Into, Merge Department. Retire and Delete confirm by name | Help term on Code: "Starts the codes of its goals and KPIs, such as BM-O1. Codes already set keep theirs." On Head and Head Is: "Sets this function's goals on Performance. Anyone who reported to the last head reports to the new one." On Acting Head: "The head's role is open, so the first person above it acts as head." | The order the lines move in, who is skipped and why: §6.1. That the head's role is given and taken back: §6.1, identity.md. What merge moves and what stays with the department: §6.1, performance.md §11. That the deploy never renames one: foundation.md §6.1 |

### 10.2 Phone layout

| Screen | First on a phone | Left off a phone | Main action | Navigation |
|---|---|---|---|---|
| People · Organogram (`organogram`) | Not the tree shrunk: Search, Download PDF and a Focus or Everyone switch (TB, 19/10/2026), opening on Everyone. **Everyone** is the whole company as one indented list, the CEO first: a row per person or open role (initials, name with its Head mark, title and department, its direct count), open to the third level and folding below it; a tap opens Focus on that row. **Focus** is one card and what is around it: the path from the top as chips (a tap moves there); Reports To with the manager's card; the focused card, larger and outlined, with its team ("3 direct · 13 in all", §6); Direct Reports; Dotted Line, the people with a dotted line to them; Same Manager, their colleagues, or at the top Also At The Top, so each card at the top can be reached and given a line. Every card carries title and department, its Head mark beside the name where it heads a department (under the name when the name needs the room), its team and a dotted-line tag where set. A search lists the people and roles that match as cards; a tap focuses one | The drawn tree, the legend and its help terms, the seat count, Expand All, the since and arrangement line, and dragging to reassign (desktop only) | Tap a card to focus it; tap the focused person for their sheet (Send Message, Open Record, Change Manager, full width at the foot); on a focused vacant seat, Create Vacancy and Edit Role full width; Add Role in the floating button; Show Top returns to the top | Bottom bar People; the People tabs along the top |
| ESS · Org Chart (`org-chart`) | The same two views, opening on Focus at the signed-in employee (their path, their manager, them, their reports and colleagues); at the top, the CEO, for someone who is not on the chart. Everyone opens the path down to them and marks their row You. Search, Also At The Top and Download PDF work as on the builder | The drawn tree, the legend, the seat count, every edit | Tap a card to focus it; tap the focused person for their sheet (Send Message; My Profile on your own); Show Me returns to the employee | Bottom bar; the ESS tabs along the top |
| Recruitment · Vacancies (`vacancies`) | Not in the demo yet: suggested vacancies as cards (role title, department, a status pill) | The reporting line, shown in the card's sheet | Create Vacancy, full width at the foot of the sheet | Bottom bar; the Recruitment tabs along the top |
| People · Employees (`employees`) | Import and Add Employee; the four KPI cards two to a row; the count per work arrangement; All Employees as person cards (name and department, Employment Status pill, Department, Line Manager) | The page subtitle; the Arrangement, Attendance Today and View Details columns (they show in the employee sheet) | Tap a person card: the employee modal as a bottom sheet, its buttons full width. Move To Department is desktop only: a phone moves people with Add People on People · Departments | Bottom bar People; the People tabs along the top |
| People · Departments (`departments`) | Search, the In Use, Retired and All chips, then the departments as cards (name and code, Head, People, a status pill) | The count line, the Open Roles column (in the department's sheet) and each person's Move To (a phone moves people with Add People, or the record's Department) | Tap a card: the department in a bottom sheet, its people as rows and its buttons full width at the foot; Add Department in the floating button | More, People; the People tabs along the top |

## 11 · Edge cases

- **No CEO / multiple roots:** more than one employee without a line manager. The chart shows each
  root and flags it; HR resolves it on the builder. The CEO's tree comes first; on a phone the other
  roots are listed under Also At The Top.
- **Cycle:** a reassignment that would close a loop is rejected at the write with a clear message,
  including a loop through a vacant seat (a seat placed under one of its own reports).
- **Vacant seat with reports:** drawn as a dashed node; its reports hang from it; it offers the
  Recruitment hand-off. Their approvals and team scope pass to the first person above the seat (§6).
- **A seat the sheet gives a line manager:** the importer gives the seat that line. The roster
  fills it only while the seat has none, so a line set on screen (Edit Role) stays.
- **Dotted line to a vacant seat:** allowed; the dashed tag names the vacant role.
- **Close Role on a seat with reports, or a department's open head role:** refused; give the
  reports another line (a drag, Change Manager) or the department another head first (§6).
- **Deactivated or departed employee:** drops out of the tree; their former reports surface as
  needing a new line manager on the builder. Meanwhile their reports' approvals and team scope pass
  to the next active manager above the leaver, or the CEO (§6).
- **Very wide span** (one manager, many reports): the branch collapses by default past a threshold
  with a "+N more" affordance.
- **Very large org:** if the whole-tree read becomes heavy, children lazy-load on expand (§5, §13).
- **Empty state:** before the first import, the builder shows the import call to action.
- **Open Record for someone who may not open records:** not offered. It used to be, and sent most
  staff to Home and line managers back to the Organogram; the sheet shows what the chart already
  holds instead (§8).
- **Send Message to someone without a login:** Community refuses it with its own message; the
  sheet does not guess who has one.
- **Your own card:** My Profile instead of Send Message. **The CEO's card:** no Change Manager.
- **Download PDF on a login with no email:** downloads as for anyone; nothing is emailed.
- **A PDF the render job gives up on:** the screen waiting on it says so and they press again;
  pressed twice, two PDFs are drawn, each downloaded where it was asked for.
- **The person who asked leaves the screen while it is drawn:** it still downloads wherever they are
  in the app; closed, the app gets nothing and the PDF leaves the vault a day later.
- **A very wide or tall chart:** the page grows with it; past 4,900 mm it is drawn smaller (§6).
- **A new head who reported to the old head** (promoted from inside): they take the old head's place,
  so they never end up reporting to someone who now reports to them (§6.1).
- **The new head heads another department too:** they stay where they work and keep their own line;
  both departments' people report to them.
- **The head leaves** (archived): the department still names them until Set Head names another; their
  login is closed, so their role no longer matters, and Performance leaves the function to the CEO
  and Operations & People meanwhile.
- **A move that would make a loop** (a manager moved under someone who reports to them): that one
  line stays as it was, the rest is saved, and the Organogram shows the result.
- **Moving the CEO:** their department changes; their line never does.
- **Retire with people still in it:** refused with how many, and Merge Department is the way.
- **Delete a department used before:** refused (`DEPARTMENT_IN_USE`); Retire Department keeps its
  history.
- **Restore Department:** it comes back with no head; Set Head gives it one.
- **More than 25 people to move:** Add People takes 25 a press; Move To Department takes the rows
  picked on the page.
- **A renamed department after the next deploy:** it stays as named; the loader finds it by its code
  and never makes the old name again (foundation.md §6.1).

## 12 · Donor code

| From | File | Change on the way in |
|---|---|---|
| pixie | `src/shared/org_workflow/` (1,336 lines, per MILESTONES M2 notes) | Reporting lines. Take our table names, drop the brand schema. It already backs permission scope; the organogram is a read over it |
| MyCity | the staff list spreadsheet | Seed the initial tree. Resolve the free-text Line Manager to ids, reconcile department names, flag column-shifted rows for a human rather than guessing (see §13) |

### 12.1 Seed structure from the staff list (2026)

Recorded here so the real senior structure is not lost before the import is built. Names, titles and
reporting lines only, no contact details, pay or bank. Lines marked "(assumed)" were reconstructed
where the sheet was ambiguous and a human should confirm them (see §13). Twenty seats from the
sheet, eighteen filled and two vacant; with the build account the chart holds twenty-one.

- Ifeoma Mbonu · Chief Executive Officer · General Management (root, no line manager)
  - Bode Oluwasanmi · Chief Technology Officer · Technology
    - Oladotun Shola-Adido · Back-end Manager · Backend Operations
      - Tobiloba Iyanuoluwa Dada · Content & Listing Associate
      - Bassey Ekpe · Content & Listing Associate
    - JBS Praxis Team · Implementation Partner · Implementation (the build account: not in the
      sheet; `roles.json` puts the post under the CTO, TB 19/10/2026)
  - Etudor Edidiong · Program Manager · General Management
    - Cynthia Osasere Osakunih · Operations & People Lead · HR & Operations (assumed: her row was column-shifted and the manager cell read "Program Manager")
    - Chinyere Elechi · Head PR, Marketing & Brand Strategy · Sales & Marketing
      - Precious Iyeserhen · Graphics Designer
      - Aaron Agama · Social Media Manager
      - Similoluwa Michael · Graphics Design Associate
    - [Vacant] Head Sales & Revenue · Sales & Marketing (under the Program Manager: the sheet's VACANT row says so since TB confirmed it, 19/10/2026)
      - Tochukwu Ifeanyi · Marketing Lead, Abuja (dotted line to Head PR)
      - John Ojelola · Marketing Lead, South West (dotted line to Head PR)
      - David Idowu-Agida · PR & Marketing Lead, MyLagosApp (dotted line to Head PR)
      - Gideon Fidelis Ekom · Marketing & Growth Officer, Enugu (dotted line to Head PR)
      - Adaeze Chike · Marketing & Growth Officer, Abia (dotted line to Head PR)
      - Victor Esuk · Marketing & Growth Officer, Imo (dotted line to Head PR)
      - Rabi'a Zawiya · Marketing & Growth Officer, Kano (dotted line to Head PR)
  - [Vacant] Technical Assistant · General Management (under the CEO, TB 19/10/2026)

The CTO (Bode Oluwasanmi) heads the technology line under the CEO, with the back-end team beneath
him. The two vacant seats (Head Sales & Revenue, Technical Assistant) seed as vacant seats and can
be sent to Recruitment (§3). The marketing and growth officers report to the vacant Head Sales &
Revenue with a dotted line to Chinyere Elechi (Head PR), the matrix case the v1 full matrix draws;
while the seat is empty, Etudor Edidiong (Program Manager) answers for them (§6).

## 13 · Open questions

- **Inventory ratification.** Adding Organogram and Org Chart takes the fixed inventory from 85 to
  87 (MILESTONES §18). Needs a recorded decision, then rows in PROGRESS, the summary counts, the
  `SCREENS` constant in `scripts/check/progress.js`, the ⌘K and permission registry. Who signs off,
  by when.
- ~~**Paging exemption.**~~ Settled 17/10/2026: the tree is one bounded read, `completeQuery()` with
  a ceiling of 2,000 nodes (§5).
- ~~**Permission keys.**~~ Settled 17/10/2026: the read takes `ess` view, which every member of
  staff holds, rather than a key of its own; nothing restricted is in the payload for anybody. A
  separate `org_chart` key would be a migration against a grant nobody needs (§5, §8).
- **Owner and milestone.** The builder rides on People · Employees (GE, M0) and the viewer on ESS
  (AJ, M1); the feature is being driven by TB. Confirm the real owner and milestone with the team.
- **Avatars.** Initials chips to start (the spreadsheet has no photos); real photo upload via the
  upload engine and vault is a later pass. Confirm.
- ~~**Data cleanup on import.**~~ Settled 17/10/2026: the Line Manager cell is read by
  `src/modules/organisation/manager-text.js` (a name, a name with a post, a post, or a post with a
  dotted line beside it), resolved to a person or to the seat holding that post, and a cell that
  matches nothing is a problem on that row, never a guess. The sheet's own DOB and Phone columns are
  not imported at all (`docs/guides/foundation.md` §6.1).
- **Seed reporting-line gaps (§12.1).** ~~Who the vacant Head Sales & Revenue reports to.~~ Settled
  19/10/2026 (TB): the Program Manager, and the Technical Assistant seat the CEO, both written into
  the sheet's VACANT rows. Still open: Cynthia Osakunih's line manager is inferred from a
  column-shifted row. Confirm it with People.

## 14 · Change log

- 07/12/2026 · JP · Nothing on the Organogram changed: the employee record's Documents tab and a leave request's handover note take 50 MB (was 15 MB), and the drop box reads so (`foundation.md` §14).
- 25/11/2026 · JP · Nothing on the Organogram changed: Add Employee and Edit Record now refuse a start before the 18th birthday, check the pension PIN and warn on pay below the minimum wage, rules kept in `docs/guides/foundation.md` §6.16 (QA audit BG-043, BG-044, BG-045).
- 25/11/2026 · JP · QA BG-041 (F37b): Close Role on an open role's Edit Open Role, on desktop and on a phone's focused vacant seat; asked first, and refused while anyone reports to it, on screen and by the server, which also refuses a department's head role (`SEAT_HAS_REPORTS`, `SEAT_HEADS_DEPARTMENT`, 409; §5, §6, §9, §10, §11). A reverted staff import still closes the seats it made. QA BG-047: `employees.list` gives the assistant each row's `employment_status` in People's words (§9). Tests: `tests/integration/organisation.test.js`, `tests/integration/assistant.test.js`, `app/src/features/organogram/OrgTree.test.tsx`.
- 24/11/2026 · JP · QA BG-005 (JBS Praxis decision): a line manager who has left no longer holds up their reports' requests: `employee_effective_manager` (new `migrations/1161_effective_manager_skips_leavers.sql`) passes over a manager who is archived, left or suspended to the next active manager above them, or nobody (then the CEO), as it already did for a vacant seat (§4, §6, §11). Approvals (`shared/workflow/approvers.js`), team scope, the managers' notifications and the performance reviewer read it. Nothing on the Organogram or Org Chart changed. `tests/integration/workflow.test.js` ("a line manager who has left").
- 24/11/2026 · JP · From the 23/11 staging faults brief (faults #3 and #4) and JBS Praxis's answer: Change Manager and a drag on the chart keep offering every active person; `REPORTS_TO_SELF` and `REPORTING_LOOP` are answered on the field as before and never recorded on System Health, on the line-manager route, an employee's own record and a seat (§5). `tests/integration/organisation.test.js`.
- 17/11/2026 · JP · People · Leave and Leave Types gained the relief officer and handover note (`docs/guides/ess.md` §6, §10), in the People folder this guide shares. No Organogram or Departments screen changed.
- 16/11/2026 · TB · Nothing on the Organogram or Org Chart changed. Beside them in `src/modules/organisation/`, `organisation.library.js` gives the Document Centre's Library a person's rent evidence (`document-centre.md` §6.2).
- 14/11/2026 · JP · §10: on a computer, a person's card on the tree (Organogram and Org Chart) has the person's name as its button, described by their job, so the keyboard and a screen reader open them by it; a press anywhere on the card still opens them, and the fold button stays its own control. The card was a focusable box with no role or name. Found filming the Milestones 0 and 1 videos (`docs/runbooks/training-videos.md` §7); `OrgTree.test.tsx`.
- 13/11/2026 · JP · §9: `seats.summary`, the structure's roles in figures for Praxis AI's Overview (`praxis-ai.md` Appendix B PR 7). Nothing on screen changes.
- 12/11/2026 · JP · Nothing on the Organogram or Org Chart changed. Beside them in `app/src/features/people/`, the employee record gains a Tax and Pension tab after Job and Add Employee and Edit Record a Tax and Pension step (`Employee360.tsx`, `EmployeeForm.tsx`, the new `TaxAndPension.tsx`; `docs/guides/foundation.md` §14, `docs/guides/payroll.md` §13.1 items 41, 44 and 46). Like the other restricted fields, the numbers, the NHF choice, the State and the declared rent are never on an organogram card, a person's sheet or the PDF (§6).
- 12/11/2026 · AJ · Nothing on the Organogram or Org Chart changed. Beside them, the employee record's Documents tab opens a document beside the list (`ListDetail`, F31; `foundation.md` §14), and M5 now creates a hire with a placeholder work email until Complete Onboarding (`offers.md` §3 step 5) and keeps the hire's home address through `organisation.updateEmployee` from the upload page.

- 12/11/2026 · AJ · Nothing on the Organogram or Org Chart changed. Beside them, the employee record gains a Documents tab after Login (`EmployeeDocuments.tsx`, on the `documents` routes, `docs/guides/foundation.md` §2, §14), for M5.
- 11/11/2026 · AJ · Nothing on the Organogram or Org Chart changed. The organisation module gains `setBvnIn` and `hasBvn` (service and repo) for M5's onboarding: the hire's BVN on `employee.bvn`, emitting `employee.updated` with only whether it was entered (foundation guide §6.1, `offers.md` §3 step 6).
- 11/11/2026 · TB · Frontend paths: ESS's Org Chart tab is one case in `app/src/features/ess/index.tsx`,
  so this guide claims that file rather than the whole ESS folder, whose other tabs are other guides'
  (My Training is `knowledge.md`'s, built in M10 PR 5). Nothing on the Org Chart changed.
- 11/11/2026 · TB · ESS's screen switch (`app/src/features/ess/index.tsx`) gains My Training (`knowledge.md`); ESS · Org Chart is unchanged.
- 11/11/2026 · JP · Create Vacancy on a vacant seat fills in its line manager as the hiring manager only when they may be one (active, holding Recruitment, in the writer's scope); otherwise New Vacancy leaves Hiring Manager to pick (`recruitment.md` §6.1, fault #3 of the 11/11 staging brief).
- 10/11/2026 · JP · The employee record gains the tax and pension numbers payroll's statutory report reads (`tax_id`, `pension_pin`, `pension_administrator`, `nhf_number`; migration `6020`, `docs/guides/payroll.md` §4.1): `PATCH /employees/:id` takes them and the 360 returns them, masked as `employee.statutory`. Like the other restricted fields they are never rendered on an organogram card, a person's sheet or the PDF (§6). No screen asks for them yet.
- 06/11/2026 · GE · A hire fills its vacant seat: `organisation.fillSeat` (§6) for Recruitment's
  `vacancies.hiredIn`, with `org_seat.filled` (§7). The person takes the seat's department and line,
  and the seat's reports and open roles report to them.
- 06/11/2026 · GE · Create Vacancy on a vacant seat: New Vacancy now looks the seat up
  (`GET /recruitment/vacancies/suggested?org_seat_id=`) and opens with its title, department, reporting
  line and line manager (as the hiring manager) filled in; the department is no longer left to pick
  (`recruitment.md` §3 step 1).
- 05/11/2026 · GE · (auditor) M4 close-out (P15): Create Vacancy on a vacant seat (the drawn tree and Focus)
  opens New Vacancy on Recruitment with the role's title and its seat (`org_seat_id`), so the vacancy keeps
  the seat: it leaves Suggested From Organogram and the seat holds one live vacancy. It shows to who may also
  create a vacancy (`recruitment` create), as New Vacancy needs. The department is picked on the form.
- 05/11/2026 · AJ · No change to the Org Chart: `app/src/features/ess/index.tsx`, which also renders it, gained the My Requests tab (M8, `docs/guides/ess.md`).

- 03/11/2026 · JP · People's forms are Praxis AI cards (§9; `praxis-ai.md` decisions 33 and 36):
  Add Employee and Save Record with the work record alone, Save Line, Add Department and Save
  Department, Add Role and Save Role, each through this module's own function in its own
  transaction (`organisation.cards.js`), under the controller's rules (scope, field masks, the
  grant over everyone for departments). `EmployeeUpdate`, `EmployeeReportingUpdate`,
  `DepartmentUpdate` and `OrgSeatUpdate` keep their rules, their fields shared with the cards'
  schemas. No screen changed.
- 01/11/2026 · JP · Praxis AI Engine PR5 (`praxis-ai.md` §6.15, §6.17): `employees.list` carries a matrix probe (a report of the asker's listed, an outsider never, for a team or own reader); `organisation.ai.js` accounts for `EmployeeCreate`, `DepartmentCreate` and `OrgSeatCreate` in `not_offered`, as gate 23 asks of every module.
- 01/11/2026 · JP · §9: `employees.summary`, the register counted for the assistant by department, status, arrangement, type, manager or confirmation due (Praxis AI Engine PR3, `docs/guides/praxis-ai.md` §6.13). Nothing on screen changes.
- 28/10/2026 · JP · People · Employees' Department filter, Set Head's Open Role and the reporting form's Open Role read their lists 25 at a time and load the next page as the menu nears its end; a vacant seat already chosen reads as its role until its page loads (FRONTEND_FOUNDATION F32, `docs/guides/foundation.md` §6.18). They look as before.
- 27/10/2026 · JP · The Head mark (JBS Praxis, 27/10/2026; §4, §6, §10): each department in use marks its head's card, Head on the person or the open head role and Acting Head on the first person above an open one, its code added when the department is not the card's own (*Acting Head · PG*). `OrgNode.heads` carries them from the read (`repo.departmentHeads`, `organisation.headOf`), so the desktop cards, the phone's tiles and the PDF say the same words; a person's sheet gains Head Of.
- 27/10/2026 · JP · §6.1 records two more answers of JBS Praxis: a head's reach is their reporting line, not the whole department, and Head of Department goes to heads and acting heads who need it, as built.
- 27/10/2026 · JP · People · Departments (#103), from JBS Praxis's four answers of 27/10/2026: departments are kept on screen, with nothing about them in code (§1 to §11). Add Department, Edit Department, Set Head (a person or an open role), Add People, Move To, Merge Department, Retire Department, Restore Department and Delete Department (only one never used), on new routes (`GET /departments/:id`, `POST /departments/:id/people`, `POST /departments/:id/merge`, `DELETE /departments/:id`) beside the old ones. Reporting lines follow the head: a new head takes the old head's place and their people, and a person moved in reports to the head unless their manager is already there (§6.1). The head, or whoever acts for an open head role, holds Head of Department while they head, given and taken back by the system (`user_role.from_headship`, migration 2600), so they set the function's goals with no second step. People · Employees gains Move To Department on the rows picked, and a new Department on Edit Record moves the person the same way. ⌘K opens a department on its screen (it opened Settings · Organisation, which never listed them). The deploy loader gives departments and heads only to a database that never had them, and never renames one or sets a head after (foundation.md §6.1). One level only: `parent_department_id` stays unused.
- 26/10/2026 · JP · Nothing on the Organogram or Org Chart changed. People · Leave, whose code this guide's map also covers, now shows on its chips the unread notices about the requests under each status (ess.md, notifications.md §6).
- 26/10/2026 · JP · Nothing on the Organogram or Org Chart changed. Beside them, from the QA bug register: ESS · My Leave and People · Leave name the real approver and mark a request past the allowance with its days and balance (`docs/guides/ess.md`), and Add Employee refuses a negative Gross Monthly (`docs/guides/foundation.md` §6).
- 26/10/2026 · JP · From the User Guide audit's screen defects: Add Role (and ⌘K's) needs `people` create, as `POST /org-seats` does; a refused drag or open role says the server's reason ("That would make a loop in the reporting line."), not the last call's; the open role's Department is the shared picker of departments in use, searched on the server; Change Reporting Line asks for an open role when An Open Role is chosen ("Pick an open role"). Create Vacancy stays, opening Recruitment's Coming Soon (the owner, 26/10/2026).
- 26/10/2026 · JP · From the User Guide audit's screen defects: the "sit at the top" banner shows only on People · Organogram to those who may move people; a desktop search opens the folded branches holding its matches; §10.1's ESS · Org Chart row names Open Record and Change Manager by grant, as §8 does.
- 25/10/2026 · JP · Nothing on the Organogram or Org Chart changed. Beside them, People · Leave and ESS · My Payslips open a record in a sheet on a phone, never below the list (FRONTEND_FOUNDATION F31, `docs/guides/ess.md` §10).
- 25/10/2026 · JP · A line or dotted manager must work here now: Change Reporting Line and Add Employee refuse someone archived, left or suspended (`MANAGER_NOT_FOUND`, on the field), and Add Employee's picker offers only active staff, so nobody reports to a person the tree no longer shows (`docs/guides/foundation.md` §6.16).

- 22/10/2026 · TB · Nothing on the Org Chart changed. Beside it in `app/src/features/ess/`, My Performance opens My Scorecard from the person's own scorecard link (`docs/guides/ess.md`, `docs/guides/performance.md` §14).
- 22/10/2026 · GE · §9: Praxis AI's "add an employee" opens Add Employee on `?new=1`, which the screen now reads (`useNewLink`; it never opened the form before), filled from `organisation.EmployeePrefill` (`praxis-ai.md` §6.4).
- 22/10/2026 · TB · Nothing on the Org Chart changed. Beside it in `app/src/features/ess/`, My Performance gains My Commitments (Performance PR 4, `docs/guides/ess.md`).
- 21/10/2026 · TB · Nothing on the Organogram or Org Chart changed. Beside them, the employee record's Attendance tab becomes Work Schedule, after Job (`Employee360.tsx`, attendance's PR 3, `docs/guides/attendance.md` §6.13, §10); Reporting Line and Change Manager are untouched.
- 19/10/2026 · TB · No change to the Org Chart: My Documents, in the ESS folder this guide shares, opens a PDF or a photo in the file viewer and draws a PDF's preview in the app (`docs/guides/ess.md` §10).
- 19/10/2026 · TB · Download PDF downloads on the device that pressed, never by email (`docs/guides/foundation.md` §6.12, TB's decision; §3, §5 to §7, §11): the request reads and lays out the chart and queues it through `documents.generate`, answers 202 with the file pending (`ExportFile`), and the screen waits on `GET /exports/:id` and saves it. `org-chart.export.js`, the `org-chart-export` email, the three outbox handlers and the "Your organogram PDF failed" notice are gone; the `org_chart` type is an export, kept a day and never locked. A login with no email is no longer refused.
- 19/10/2026 · AJ · The employee record (`Employee360`) carries `photo_url` at 384 px, and its header shows the face (`ProfileHeader` `photo`), initials when there is none. TB to review.
- 19/10/2026 · AJ · Every node carries `photo_url` (`OrgNode`, from `shared/db/person.js` at 192 px; null for a vacant seat): the desktop chart, the phone's tiles and a person's sheet show the face through `Avatar`, initials when there is none. The Download PDF keeps initials. TB to review.
- 19/10/2026 · AJ · `employee` gained `photo_document_id` (1170): the person's photo, a vault document of type
  `employee_photo` that every signed-in colleague may read. `organisation.photo.js` sets and clears it
  (`employee.photo_updated`); ESS · My Profile is where a person changes their own (`docs/guides/ess.md`
  §3 step 1). The register, the 360 and the organogram cards do not show it yet: their rows gain
  `photo_url` next. TB to review.
- 19/10/2026 · TB · The phone and the person's sheet, from TB's four decisions of 19/10/2026 (§2,
  §3, §5 to §8, §10, §11). A phone has Focus and Everyone: Everyone is the whole company as one
  folding, indented list (People opens on it), and Focus gains the path from the top, each card's
  team in all (§6), Dotted Line (who has a dotted line to the person) and Same Manager (their
  colleagues); cards carry their department again. A card opens the person's sheet on both pages,
  with Send Message for everyone and Open Record and Change Manager by grant, replacing Open
  Record, which sent everyone outside People and the admins elsewhere. Change Manager is the
  record's reporting line form, so a phone can move a line without dragging. Download PDF is real:
  `POST /org-chart/exports`, drawn in the worker as the person asking and emailed (§5 to §7); it
  was a toast that made nothing. The Implementation Team keeps every grant until handover, so
  training runs from the build account (§8). On a phone, Add Role is in the floating button alone.
- 19/10/2026 · TB · The structure the deploy loaded drew four tops (the CEO, both open seats and the
  build account), and the seven marketing officers hung from a seat a phone could not reach. TB's
  four decisions of 19/10/2026 fix it. The sheet's VACANT rows name the seats' lines (Head Sales &
  Revenue under the Program Manager, Technical Assistant under the CEO), and the importer now applies
  a seat's line, which it used to drop without a word. `roles.json` puts the Implementation Partner
  (the build account) under the CTO. While a seat is empty, its reports' approvals, team scope and
  team notifications go to the first person above it (`employee_effective_manager`, `1160`, §4,
  §6), and a loop through a seat is refused. Screens: the CEO is the top on both pages; on a phone a
  search lists the matching cards to tap, the other cards at the top are listed under Also At The
  Top, and Org Chart starts at the top for someone not on the chart; the desktop tree opens centred
  on the CEO (§10.2, §11).
- 17/10/2026 · TB · Header gains the Capabilities row every guide now carries (README §5.2): none. In the
  `organisation` module this guide covers, the register's counts now take the Lagos date they count
  from (`organisation.repo.counts(db, scope, today)`, from `lagos.today()`) instead of the database's
  `current_date`, and the service exposes `counts(client, scope, { today })` (headcount, attrition
  over 90 days, confirmations due in 30) so Home's cards read the register's definition. The
  Organogram and Org Chart are unchanged.
- 17/10/2026 · TB · §9: open seats are searchable and the Organogram opens focused on one (`?id=`);
  people are also found by preferred and middle name.
- 17/10/2026 · TB · §9: a person is also found by their work phone, typed any way. The work phone is
  not a masked field; personal and next-of-kin numbers are, and search never reads them.
- 17/10/2026 · TB · Built (#92 and #91). §4 and §5 are the API as built: one `OrgNode` shape for a
  person and a seat (`node_id`, `node_kind`, `manager_node_id`, `dotted_manager_node_id`), the
  employee write that moves a line to a person or a seat, and the three `org-seats` routes behind Add
  Role. The whole-tree read is settled as one bounded `completeQuery()` of 2,000 nodes, and the
  all-staff read takes `ess` view rather than a key of its own, so §13's paging and permission
  questions are closed, as is the cleanup pass (the Line Manager cell is read by `manager-text.js`).
  §10.1 records People · Employees as built, with Attendance Today waiting on LA's attendance
  routes, and the builder's Edit Role beside Create Vacancy on a vacant seat (§2's "add or edit a
  vacant seat"), which is how one of the sheet's two open seats is given the line the sheet does not
  state (§13). The phone focus view of §10.2 is built for both screens, and the legend's two help terms
  with it. §12.1 is now what the deploy actually loads: the CEO over the CTO and the Program
  Manager, the back-end line, the PR branch, and the seven marketing people under the vacant Head
  Sales & Revenue with their dotted line to the Head of PR.
- 16/10/2026 · GE · §4 names the built tables: `org_seat` for vacant seats, and on `employee` the
  `dotted_manager_id`, `line_manager_seat_id` and `dotted_manager_seat_id` columns
  (`migrations/0110_employee_profile.sql`). A person reports to a person or to a seat, never both.
- 14/10/2026 · TB · §10 rewritten as On screen and mobile with the content tiers and phone layout
  tables, from the demo as built: the builder and viewer footnotes removed (tier 3, now pointing to
  §3, §5, §6 and §8), the drag instruction and the dotted-line meaning moved to help terms on the
  legend, and the phone focus view (manager, person, direct reports, tap to refocus) recorded.
  Added to §3 the People · Employees attendance setup facts and to §6 that a dotted line never
  changes approvals and that departments are data, so the removed screen text has a home.
- 13/10/2026 · TB · Recorded the real seed reporting structure in §12.1 after a review note that
  the CTO (Bode Oluwasanmi) was missing from the preview: CEO over CTO over the back-end line, the
  Program Manager branch, and the two vacant seats with the marketing dotted-line matrix. Flagged
  the inferred lines in §13.
- 13/10/2026 · TB · Guide created from the organogram brainstorm. Agreed: one live source (the
  `line_manager_id` tree), two pages (People · Organogram builder with HR-rich cards and in-place
  editing; ESS · Org Chart read-only viewer with the standard card for every employee), full matrix
  (solid plus dotted lines) in v1, vacant seats shown and sent to Recruitment as suggested
  vacancies, whole-company visibility for all staff, desktop tree with a distinct mobile focus view,
  seed from the staff spreadsheet, PDF and PNG export, internal only.
- 15/10/2026 · AJ · Ratified as #92 and #91. Frontend built on mocks in `app/` (builder with drag to reassign, viewer, levels below two collapsed at start); not wired to the API yet.
- 15/10/2026 · AJ · Screens brought to §10 and the screen conventions: the ⓘ note under the chart is gone, the subtitle is shortened, and the chart is marked as content for gate 8.
- 16/10/2026 · TB · Frontend foundation PR 3 (Build kit): the screens around the org chart moved onto `@mycity/ui` (`DataView`, `KpiCard`, `ProfileHeader`, `Timeline`). The chart itself is unchanged: its connector lines are still the app's own CSS, since the tree is one screen's drawing rather than a shared component.
- 16/10/2026 · TB · The `organisation` module gained its first service code, for sign-in only: find and create a department (with a generated code) and an employee (number from `numbering.allocate("employee")`, extra fields in `profile`), used by `create-admin` and the Users invitation. No routes yet; the tree and the employee screens still run on the mock. The employee 360 has Send Invite (`docs/guides/identity.md`).
- 16/10/2026 · TB · `employee` gained `home_address` (masked as personal details) and `contract_ends_on` for consultants and contractors (`0210`), in the contract and the organisation insert; `create-admin --build-account` writes both.
- 16/10/2026 · TB · `EmployeeCreate` and the organisation insert also take `middle_name`, `preferred_name`, `personal_email` (masked as personal details), `confirmation_due_on` and `confirmed_on`, columns since `0040`; the build account fills them all.
- 19/10/2026 · LA · ESS's tab switch (`app/src/features/ess/index.tsx`) takes Work Location Requests from its own file (`docs/guides/attendance.md` §10); Org Chart is unchanged.
- 19/10/2026 · GE · `app/src/features/ess/Queries.tsx` (My Queries) moved onto the contract under the queries guide; nothing the Org Chart viewer shows or does changed.
- 19/10/2026 · LA · Nothing on the Organogram or Org Chart changed. Beside them in `app/src/features/people/` the employee record gains an Attendance tab (`Employee360.tsx`, `docs/guides/attendance.md` §6.13, foundation.md §10) and the INTERIM `EmployeeDetails.tsx` is deleted; in `app/src/features/ess/` My Profile's week shows each day's place (ess.md). Change Manager and `ReportingForm.tsx` are untouched.
- 19/10/2026 · TB · Nothing on the Organogram or Org Chart changed. Beside them, My Profile's Home Address (`app/src/features/ess/Profile.tsx`) suggests addresses as it is typed (`docs/guides/foundation.md` §6.13, `docs/guides/ess.md`).
- 20/10/2026 · GE · Nothing on the Organogram or Org Chart changed. The organisation module gains `setBirthday` (service and repo), which records a birthday known only as a day and month (`employee.birth_day`, `birth_month`, migration `1180`) for the staff loader; it emits `employee.updated` with the two fields before and after (foundation guide §6.1, community guide §3 step 3).
- 20/10/2026 · TB · Nothing on the Organogram or Org Chart changed. An employee's home address is a picked place (F27, `docs/guides/addresses.md`): `EmployeeCreate` and `EmployeeUpdate.home_address` take a `PlaceInput` (left out, it stays), the organisation service keeps it through `shared/places` (owner `employee.home_address`) and registers how its line is rewritten in `organisation.events.js`. No People form asks for it; `create-admin` no longer types one.
- 20/10/2026 · TB · Nothing on the Organogram or Org Chart changed. Beside them, the employee record (`app/src/features/people/Employee360.tsx`) names its place on the hub's trail with the person's name (`useTrailTitle`, FRONTEND_FOUNDATION F29; `docs/guides/foundation.md` §14).
- 22/10/2026 · TB · Performance PR 1: a department carries its code and its head, a person or a vacant seat (`head_employee_id`, `head_seat_id`, migration 2100), with `head` and `acting_head` on `Department` and `organisation.headOf()`; MyCity's five departments, the chart's titles and seven vacant seats are kept true by the staff loader (`seeds/staff/nomenclature.json`).
- 22/10/2026 · TB · Nothing on the Organogram or Org Chart changed. Beside them in `app/src/features/ess/`, My Performance (`Performance.tsx`) is built on the real API by Performance PR 3 (`docs/guides/ess.md`, `docs/guides/performance.md` §10).
- 25/10/2026 · JP · The builder's Add Role, an open role's Edit Role and Create Vacancy, and dragging a card follow People's edit grant, as Change Manager already did: a reader who may only view People (a line manager) reads the tree without offers the server refuses (`OrgTree.test.tsx`). History names the fields a change touched in words (`docs/guides/foundation.md` §6.16). Found while writing the M1 User Guide.
