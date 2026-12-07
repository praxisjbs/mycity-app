# MyCity Hub — Backend

The MyCity App ERP backend: one Express API and one worker, serving the staff app at
`hub.mycityapp.io` and the public site at `go.mycityapp.io`. Built by JBS Praxis, M0 to M11,
9 October to 18 December 2026.

This README is the map every engineer follows. It says **where every file for M0 to M11 lives, what
goes in it, and the rules a change must keep**. If you are about to create a file that is not in this
map, read §11 first.

---

## 1 · Read these before writing code

| Document | What it settles |
|---|---|
| `docs/MyCity-ERP-Documents/MILESTONES.md` | Scope, decisions A1 to A26, gates, schedule, each milestone's definition of done. **Binding** |
| `docs/MyCity-ERP-Documents/REUSE_MAP.md` | Which donor file each piece comes from. Wins over MILESTONES where they disagree |
| `docs/SYSTEM_ARCHITECTURE.md` | Servers, processes, request lifecycle, events, release pipeline |
| `docs/BACKEND_STRUCTURE.md` | The M0 foundation in detail: shared layer, contract, numbering, documents, imports, AI, pagination, first administrator |
| `docs/BACKEND_GUIDE.md` | **How to write backend code here**: layers, a worked endpoint, what to reuse, done checklist. Read before any backend change |
| `docs/DATABASE_SCHEMA.md` | **The database design**: the core every milestone attaches to, each milestone's tables as built and what it still owes, and what is not built and why. Read before any milestone's schema work |
| `docs/MIGRATIONS.md` | **The migration and reference-seed conventions**: numbering, idempotency, DOWN, table shape, matching the code, what a seed may hold (A26), checks before the PR. Read before any migration |
| `docs/FRONTEND_GUIDE.md` | **How to write frontend code here**: contract client, 25-per-page lists, what a screen carries (three tiers, help terms, word limits), two shells, one form system. Read before any frontend change |
| `docs/FRONTEND_FOUNDATION.md` | The frontend foundation: decisions F1 to F32 (binding) and the three PRs that build `packages/ui` |
| `docs/COMPONENTS.md` | Every shared component in `packages/ui`, generated from the code. Check it before building anything; a missing one is added with `npm run new:component` |
| `docs/guides/<module>.md` | One full-stack engineering guide per feature: backend, API, events and every screen it touches, and how they relate. A change passes through its guide first |
| `docs/PROGRESS.md` | The 86 screens and the M0 items, ticked as they are built, with a note per change |
| `CLAUDE.md` | What an AI assistant reads first: which documents to read for a backend, frontend or full-stack task, and how to finish one |
| `docs/MyCity-ERP-Documents/demo.html` | What the product looks like. UI and layout reference only, never a source for data or rules |

Donor code: `C:\praxis-ls` and `C:\pixie-girl-hub`. Port from them; never copy a file without the
changes the reuse map lists.

---

## 2 · Stack

PostgreSQL 16 · Node 20 + Express (CommonJS) · Redis + BullMQ · Socket.io · Zod · `pg` with
parameterised SQL (no ORM) · `decimal.js` for money · headless Chromium for PDFs · ffmpeg · ClamAV ·
Gemini (through `services/ai` only). Timezone Africa/Lagos. Currency NGN. English only.

---

## 3 · Repository map

```
mycity-app/
├── app/                      staff React + Vite app (frontend team), served at hub.mycityapp.io
├── public-app/               public React + Vite app (frontend team), served at go.mycityapp.io
├── packages/ui/              @mycity/ui: the one design system both apps import. 166 components in
│                             groups: Foundations, Actions, Layout, Display, Navigation, Overlays,
│                             Help, Feedback, Forms, Data (DataView, Kanban, Calendar), Charts,
│                             Documents, Maps and Shell; plus the tokens, the form system, the data
│                             client and lib/ (formats, preferences, the upload transport). A heavy
│                             part is a boundary around its own *.draw.tsx chunk (F22: the charts,
│                             the editor, the maps). With gallery/ (npm run gallery, served on
│                             staging at /gallery/) and a test per component;
│                             catalogue in docs/COMPONENTS.md (FRONTEND_GUIDE §9)
├── src/                      backend source (§4, §5)
├── packages/contract/        Zod schemas + GENERATED contract.gen.ts (§6.2); guide.js, the User Guide's
│                             one parser, filter and passages (the API, the mock and check/user-guide.js read it);
│                             guide-search.js, its search's words half and ranking (the API, ⌘K and the mock);
│                             plan.js (+ plan.d.ts), the delivery plan's one reader and rule (F14: the app's
│                             build, the app and the API decide what opens by it)
├── migrations/               NNNN_name.sql schema steps (§6.3)
├── seeds/reference/          NNNN_seed_name.sql reference-data steps, applied by db:migrate
├── seeds/build/              synthetic data, CI and local only
├── seeds/staging/            demonstration data, staging only. Never production
│                             (40_workspace.js: My Workspace's tasks, shared, repeating and
│                             reminded ones, the week's Support Needed lines and the calendar,
│                             through their services, tested by tests/integration/
│                             workspace-staging-seed.test.js; 45_performance_plan.js: MyCity's Q4 2026 plan, its quarter,
│                             goals and the workbooks in performance/ through the import engine;
│                             46_performance_reviews.js: October 2026's round with a review at
│                             every stage, through the reviews service and the approval engine;
│                             47_performance_commitments.js: October's and November's commitments
│                             in every state, through the services and the approval flow;
│                             50_queries.js: the sanction chain, a rule and six queries from
│                             raised to signed and issued, through the services, tested by
│                             tests/integration/queries-staging-seed.test.js; lib/signature.js
│                             draws the pad's signature;
│                             55_recruitment.js: Careers Settings, six roles in their states,
│                             eleven applications through Apply, sittings, interview rounds
│                             and the Talent Pool, through the services, on the Implementation
│                             Team as hiring managers and panelists, tested by tests/integration/
│                             recruitment-staging-seed.test.js;
│                             58_payroll.js: six invented @example.test people, last month's run
│                             locked by the CEO and this month's computed, an advance over two
│                             months and two joiners, everyone else left out, through the
│                             services, tested by tests/integration/payroll-staging-seed.test.js;
│                             60_home.js: Home's figures, its HOME_STAGING_ROWS manifest;
│                             65_partnership_setup.js: Partnerships · Categories as MyCity sets it up (stages,
│                             impacts, types, the Events checklist and Deal Merchant Agreement, proof points),
│                             through the services, tested by tests/integration/partnerships-staging-seed.test.js;
│                             70_partnerships.js: a synthetic tracker (partners with returns, leads at their
│                             stages, proposals, agreements to Active) through the services, after taking
│                             Home's M7 rows away, tested by tests/integration/partnerships-staging-records.test.js;
│                             80_expenses.js: M8's categories, budgets, projects and requests at
│                             every stage on the Implementation Team's accounts, through the
│                             services, after taking Home's expense rows and 8099's categories away,
│                             tested by tests/integration/expenses-staging-seed.test.js;
│                             90_knowledge.js: ten SOPs across MyCity's five departments and two
│                             real courses (knowledge/: sops.js, courses.js and the two PDFs' pages),
│                             through the services, tested by
│                             tests/integration/knowledge-staging-seed.test.js; lib/)
├── seeds/staff/              MyCity's real staff (track A): staff-list.xlsx (the sheet) and roles.json
├── seeds/lib/                code shared by the build and staging seeds (leave-sample.js)
│                             (roles, CEO flag); loaded on staging and production by each deploy (TB,
│                             16/10/2026; docs/guides/foundation.md §6.1). The repository is private
├── templates/documents/      PDF templates (HTML); fonts/ the faces a document embeds itself (the training certificate's Cormorant Garamond, OFL)
├── templates/email/          mail templates (HTML)
├── templates/import/         import template definitions
├── assets/brand/             logo.png (the lockup on every PDF until Settings · Organisation holds a Logo); vector masters, pin mark, app icons
├── assets/fonts/             Geist, for PDFs
├── scripts/
│   ├── ci-local.js           runs every CI gate locally, its four groups at once, full report
│   │                         (--group, --only, --except pick a CI job's share)
│   ├── lib/deal.js           deals files to CI shards by expected cost (jest's and vitest's shards)
│   ├── ci-chromium-libs.sh   a CI screens job's Chromium system libraries: the cache, else the mirror
│   │                         raced against the set another screens job of the run shares (ci.yml)
│   │                         and, when the mirror cannot serve it, the set less the optional fonts
│   ├── fe-test.js            the three frontend workspaces' tests side by side (npm run fe:test);
│   │                         in CI one job's shards of them (MYCITY_FE_TESTS)
│   ├── gen/                  contract and .env.example generators; components.js writes docs/COMPONENTS.md;
│   │                         dark-theme-samples.js writes docs/MyCity-ERP-Documents/dark-theme-samples.html (F30);
│   │                         ai-catalogue.js writes src/shared/ai/catalogue.snapshot.json, the AI manifests as
│   │                         the build declares them (npm run gen:ai-catalogue; gate 23 holds it current)
│   │                         proposal-kit.js copies the proposal design kit's tokens, Geist, city photos and
│   │                         icons into templates/proposals/ and draws the gallery's sample (npm run gen:proposal-kit)
│   ├── new-component.js      npm run new:component: a shared component with header, test and gallery page
│   ├── new-screen.js         npm run new:screen: a staff-app screen in its module, the route map, PROGRESS and the gates
│   ├── check/                the CI gates (§8); frontend: components (palette, contrast and more in PR 1)
│   │   ├── proposal-kit.js   the proposal design kit drawn at 16:9 in Chromium: page size, Geist, alt
│   │   │                     text, one PDF page a page, one column on a phone (screens group)
│   │   ├── lib/changes.js    what a change touched (git diff vs main) and its trailers,
│   │   │                     shared by check/progress.js, check/guides.js, check/readme-map.js
│   │   ├── lib/scope.js      how much of `npm run ci` a GitHub run needs: full, docs (documents
│   │   │                     only) or tested (main's tree already passed in its PR), the sets a
│   │   │                     PR's files can affect, and the job matrices (plan()); ci.yml asks it
│   │   ├── lib/copy.js       the screen copy rules: word LIMITS, word count, Title Case, explainer
│   │   │                     titles, refused button labels (gates 8, 11, 12, 17; FRONTEND_GUIDE §5)
│   │   ├── lib/gallery.js    builds packages/ui's gallery when stale and serves it (gates 8, 11, a11y)
│   │   ├── lib/screens.js    opens every gallery page and every app screen (demo.html only when touched)
│   │   │                     in Chromium at phone and desktop size, records copy, layout and anything
│   │   │                     the browser draws itself (gates 8, 11, 21)
│   │   ├── lib/source.js     reads JavaScript for the backend code gates (date-format, money,
│   │   │                     module-catalogue): comments, strings, template and regex literals apart
│   │   ├── lib/styling-exemptions.json  #18 files still exempt from F4 styling; only shrinks
│   │   │                     (read by check/palette.js and both apps' eslint configs)
│   │   └── lib/sources.js    string literals, call arguments and frontend files for the static halves
│   │                         of check/five-second.js, check/forms.js, check/dashes.js
│   ├── db/                   migrate, seed, create-admin, load-staff.js (MyCity's own staff from
│   │                         seeds/staff/, run by every deploy) with staff-nomenclature.js (the
│   │                         names of functions, posts and seats, seeds/staff/nomenclature.json);
│   │                         backup.sh (nightly) and
│   │                         restore-drill.js (weekly), installed on the server as mycity-backup,
│   │                         mycity-restore-drill
│   ├── import/               command-line import
│   ├── guide/                the User Guide's pictures: shoot.js (npm run guide:shots) takes each chapter's
│   │                         pictures on the demo build, desktop and phone, with numbered marks; lib.js,
│   │                         shared with check/user-guide.js: the chapters on disk and each picture's hashes
│   ├── video/                a milestone's training video (docs/runbooks/training-videos.md): make.js
│   │                         (script, narrate, film, assemble), style.js (the look measured from the
│   │                         M3 video), cards.js, film.js, assemble.js, people.js (filming's sign-ins),
│   │                         mail.js (the mail the app sent, shown and its links opened),
│   │                         sign.js (a signature drawn in a signature box), helpers.js (the M0 and
│   │                         M1 scenes' shared moves), mail-catcher.js (a copy of each mail the
│   │                         worker captures, for an invitation or a reset whose job is dropped
│   │                         once sent) and ai-stand-in.js (Gemini's answers written for a filming
│   │                         session with no key), each preloaded on a filming machine only,
│   │                         narrate.py and requirements.txt (the voice, Kokoro); scenes/, one a video:
│   │                         m4-recruitment-1.js (M4 part 1, Vacancies and Candidates),
│   │                         m4-recruitment-2.js (M4 part 2, Assessments and Interviews),
│   │                         m5-offers-1.js (M5 part 1, Offers),
│   │                         m5-onboarding-2.js (M5 part 2, Documentation and Onboarding),
│   │                         m6-payroll-1.js (M6 part 1, Running the Month, with the `prepare`
│   │                         both M6 parts film on: make.js m6-payroll-1 prepare),
│   │                         m6-payroll-2.js (M6 part 2, Payslips and Pay Day),
│   │                         m8-expenses-1.js (M8 part 1, Raising and Approving, with the `prepare`
│   │                         both M8 parts film on: make.js m8-expenses-1 prepare),
│   │                         m8-expenses-2.js (M8 part 2, Paying and Budgets),
│   │                         m9-settings-1.js (M9 part 1, People and Access),
│   │                         m9-settings-2.js (M9 part 2, Running the Hub),
│   │                         m10-knowledge-hub.js (M10 part 1, Policies, SOPs and Training),
│   │                         m10-praxis-ai.js (M10 part 2, Praxis AI and AI Control),
│   │                         m01-signing-in-1.js, m01-safer-sign-in-2.js, m01-finding-your-way-3.js,
│   │                         m01-home-attendance-4.js (with `morning`, the seed's attendance step run
│   │                         again once the team is in) and m01-community-mailbox-5.js (M0 and M1,
│   │                         parts 1 to 5, the last with the `prepare` it films on)
│   ├── ai/                   eval-assistant.js: Praxis AI's graded questions, asked by hand on staging;
│   │                         attack-assistant.js: its attack suite, asked of the real model on staging
│   │                         nightly through deploy-gate attack (docs/guides/praxis-ai.md §6.17)
│   │                         with a real key before a change to its prompt or loop ships (not in CI);
│   │                         samples/invoice.pdf, samples/payment-receipt.pdf, samples/mou.pdf and
│   │                         samples/mou-signed.pdf: made-up documents the evaluation set attaches, and
│   │                         a User Guide picture uploads (praxis-ai.md §6.18), no real business or account
│   ├── ops/                  health-brief.js: the Status brief made on the server (npm run health:brief),
│   │                         and with --watch the health watch that mails it when something is down;
│   │                         recheck-scans.js: one more virus scan for files from outside left pending
│   └── deploy/               deploy-gate, check-gate, release-manifest, verify-staging, rollback
├── ops/
│   ├── systemd/              four units + env templates; mycity-backup.service + .timer (nightly
│   │                         02:30), mycity-restore-drill.service + .timer (Sundays 04:00),
│   │                         mycity-health-watch-prod.service + .timer and
│   │                         mycity-health-watch-stg.service + mycity-health-watch-stg.timer (every 5 minutes),
│   │                         mycity-host-stats.service + .timer (every 15 minutes)
│   ├── provision/            provision.sh: a fresh Ubuntu 24.04 to a ready server (runbooks/server-setup.md)
│   ├── nginx/                mycity.conf (shared) + one file per host (runbooks/proxy.md)
│   ├── monitoring/           uptime-probe.js, run from outside by .github/workflows/uptime.yml;
│   │                         host-stats.sh, installed as mycity-host-stats: what fills the disk,
│   │                         for Settings · Performance (/var/lib/mycity/host-stats.json)
│   └── ssh/                  authorized_keys template for the deploy user
├── tests/
│   ├── unit/                 cross-module unit tests
│   ├── integration/          real Postgres + Redis (RUN_DB_TESTS=1)
│   ├── staging/              verify-staging suite, runs against the staging hosts
│   └── shard-sequencer.js    deals jest's files to CI's backend shards by expected cost (jest --shard)
├── docs/
│   ├── MyCity-ERP-Documents/ the client document pack
│   │   ├── letter-samples/   MyCity's six disciplinary letters, redacted to placeholders (queries.md §6.7)
│   │   └── onboarding-samples/ MyCity's offer letter, joiner forms, incentive plan and induction outline, redacted (offers.md)
│   ├── BACKEND_GUIDE.md      how to write backend code (read first)
│   ├── MIGRATIONS.md         migration and reference-seed conventions (read before any migration)
│   ├── FRONTEND_GUIDE.md     how to write frontend code (read first)
│   ├── FRONTEND_FOUNDATION.md the frontend foundation: decisions F1 to F27, the three PRs
│   ├── COMPONENTS.md         the component catalogue, GENERATED from packages/ui (never edit)
│   ├── PROGRESS.md           the screens + M0 items, updated with every change
│   ├── guides/               one engineering guide per feature, from _TEMPLATE.md
│   ├── runbooks/             deploy, rollback, backup-restore, incident, monitoring, system-health,
│   │                         add-a-module,
│   │                         proxy (nginx settings), server-setup (provisioning), github-settings,
│   │                         first-accounts (the first two logins on a server),
│   │                         staff-roster (MyCity's staff onto a server that has none),
│   │                         push-notifications (web push keys, live mail, a device's health),
│   │                         training-videos (a milestone's handover video, start to finish)
│   ├── handoff/              a build carried across sessions: its decisions, plan and log
│   │                         (push-notifications, m3-queries-sanctions)
│   ├── qa-audit/             MyCity's QA audit of staging (16-17/11/2026) and our response:
│   │                         MyCity-QA-Audit-Response.xlsx (the fix tracker shared with MyCity),
│   │                         README.md (where it stands), BRIEF.md (how a finding is verified),
│   │                         LOW-ITEMS-PLAN.md (the two PRs that clear the Low items),
│   │                         source/ (MyCity's tracker), groups/, verdicts/ (one block per finding),
│   │                         compile.py (verdicts to items.json) and build.py (items.json to the workbook)
│   └── manual/               the User Guide (Knowledge Hub · User Guide, docs/guides/user-guide.md): one
│       │                     chapter per module plus getting-started.md and quick-start.md, written as
│       │                     each milestone is approved; README.md says how to write one; img/<chapter>/
│       │                     its pictures and shots.json (taken by npm run guide:shots); served by the API
│       └── performance-guide/ the Performance training and test guide, A4 for trainers and MyCity:
│                             template.html, img/ (screenshots on the staging seed), brand/ (logos,
│                             fonts) and build.js (the standalone page in dist/; --check fits each
│                             page to A4, at most 17, and prints the PDF)
├── .github/
│   ├── workflows/            ci.yml (`npm run ci` as parallel jobs: backend in shards, backend unit, frontend, frontend tests in shards, screens per target and checks, only those a PR's files can affect, and the `ci` check over them; none on a draft PR), release.yml, rollback.yml, uptime.yml, ai-nightly.yml (Praxis AI's attack suite on staging every night, docs/guides/praxis-ai.md §6.17)
│   │                         (the uptime probe every 10 minutes)
│   ├── CODEOWNERS            who must approve each path (checked by check/codeowners.js)
│   └── pull_request_template.md
├── .claude/
│   ├── settings.json         registers the SessionStart and Stop hooks for everyone using Claude Code here
│   ├── hooks/session-start.sh  a cloud session starts as CI: Node 20 first on PATH, PostgreSQL and
│   │                         Redis running, the integration variables set, the image's Chromium named
│   └── hooks/stop-check.js   runs the process gates before Claude may finish a task, and the
│                             screen gates (8, 11, 12, 17) when app/, public-app/ or demo.html changed
├── package.json · package-lock.json · .nvmrc (Node 20) · eslint.config.js · jest.config.js
└── CLAUDE.md                 what an AI assistant reads first
```

**About `.gitkeep`.** Git does not track empty folders, so a folder with nothing in it would not
exist in a fresh clone. These folders hold a `.gitkeep` placeholder so the layout above survives:
`app`, `public-app`, `assets/brand`, `assets/fonts`, `migrations`, `seeds/build`, `seeds/staging`, `tests/unit`,
`tests/integration`, `tests/staging`. The file is empty and has no meaning to any tool.

When you add the first real file to one of these folders, **delete its `.gitkeep` in the same
commit**. A `.gitkeep` next to real files is clutter, and in `migrations/` the runner must see only
`NNNN_name.sql` files. Do not add `.gitkeep` anywhere else: an empty source file already keeps its
folder.

---

## 4 · `src/` outside the modules

These are built in M0. A milestone fills in a file listed here when its first consumer arrives; it
never creates a second copy of the concern inside a module.

```
src/
├── server.js · worker.js · app.js
├── config/        env · logger · db · redis · request-context · build-info
├── http/          routes · module-loader · route (contract-aware) · health · static (serves both builds)
├── middleware/    async-safe · request-id · access-log · environment-marker · rate-limit ·
│                  idempotency · auth · rbac · public-token · upload · error-handler
├── shared/
│   ├── errors.js · route-map.js · delivery-plan.js (what has shipped, as the API sees it: Need You
│   │                  and ⌘K leave out what the app shows as Coming Soon, by app/dist/delivery-plan.json)
│   ├── db/            tx · query-helpers · pg-types · effective-dated · person (PersonRef in SQL, photo sizes) ·
│   │                  media (MediaRef in SQL: a file's shape, page count and sizes)
│   ├── crud/          resource (makeRepo / makeService / makeController / mountResource)
│   ├── http/          validate · paged (THE pagination gate, 25 per page) · body-limits · respond
│   ├── events/        emit · outbox · catalogue
│   ├── workflow/      engine · conditions · definitions · approvers
│   ├── access/        access.catalog (the permission module list)
│   ├── organisation/  profile (Settings · Organisation's profile and brand files, the one reader for
│   │                  letterheads, system mail and email signatures)
│   ├── rbac/          grants-cache · field-mask · scope · sessions
│   ├── money/         money · fx (exchange rates read: the dollar against every currency, kept by day)
│   ├── time/          lagos · working-week · day-first · recurrence
│   ├── numbering/     numbering · schemes
│   ├── files/         sniff · mime-policy · hash · safe-name · variant-key
│   ├── documents/     vault · generate · exports · render · markdown · canonical · library (the Document
│   │                  Centre's registry: each module's `<module>.library.js`, who sees a row as SQL held
│   │                  equal to vault.canRead, and every doc type listed or named as left out)
│   ├── templates/     template-store · variables
│   ├── spreadsheet/   parse · build · csv · cells · day-first-cells · context
│   ├── import/        engine · mapping · registry · report · revert
│   ├── tokens/        public-token
│   ├── rules/         window-counter
│   ├── alerts/        alerts
│   ├── state/         state-history
│   ├── dedup/         dedup
│   ├── geo/           geo
│   ├── places/        places (every address a person enters, kept per field of a record, and the
│   │                  naming of locations saved while search was down) · token (the signature on
│   │                  every place our search or pin hands out) · owners (every address field, F27)
│   ├── notifications/ categories · fanout · views (where a record waits inside its screen, from each module's `<module>.views.js`)
│   ├── integrations/  providers (the registry of Settings · Integrations' connections) · settings (the
│   │                  one reader of a connection's values: saved here, else the server file) · state ·
│   │                  usage (each provider call counted a day, flushed every 15 s) · quota (a Free plan's
│   │                  daily limit as a hard stop) · refusals (the addresses the mail server refused)
│   ├── search/        provider · registry · search.service · screens (⌘K screens and synonyms;
│   │                  screens.test: which tabs a reader sees) · actions (⌘K actions: each screen's
│   │                  New action, Clock In, Request Leave) · warm (readies search at boot)
│   ├── ai/            manifest (reads, summaries, actions and routes, checked at load) · registry · catalogue-sync ·
│   │                  authorise (a read, a summary or an action with the person's rights, inside a 3 second
│   │                  statement timeout) · summary (the shape of a summary's figures, groups, series and
│   │                  period, one way for every module) · summary-cache (a summary's figures in Redis for
│   │                  a minute, never across people) · cite · named (a record a person names by its words,
│   │                  among a few of their own: a leave type, a late reason, a step) · change (a card's
│   │                  change laid over what is saved, held to the form's own schema) ·
│   │                  catalogue.snapshot.json (gate 23's committed snapshot of every read, summary, action and route)
│   └── observability/ scrub · metrics · error-reporter · request-stats (a minute of traffic a
│                      row and each route a quarter hour, with latency buckets, for Settings ·
│                      Performance) · process-beat (each API and worker process's own row a
│                      minute) · alert (mail, WhatsApp and webhook; also the server's mycity-alert) ·
│                      alert-mail (an alert mailed to HEALTH_ALERT_TO through the system sender;
│                      run from a release by the server's backup and drill)
├── services/
│   ├── storage/       storage.service
│   ├── media/         image-pipeline · av-pipeline · pdf-pipeline (a PDF's page count and first page) ·
│   │                  pdf-page (the first page drawn by PDF.js in its own process) · pdf-text (a PDF's
│   │                  text, for the CV reader, in its own process) · scan · reconcile
│   ├── pdf/           chromium (one browser; a slow first launch waited for and tried once more, tests/unit/pdf-chromium.test.js) · pdf.service
│   ├── mail/          system-mail.service · pace (the hourly sending limit) · smtp-errors (what a mail
│   │                  server's refusal means) · tls-check (a server's TLS and certificate) ·
│   │                  deliverability/{check, route-check, dns-check, dmarc, ptr, rbl, evaluate}
│   ├── secrets/       encryption.service
│   ├── ai/            llm.service (complete; converse, the assistant's rounds with tools; search for
│   │                  Find Prices) · governance (the switch,
│   │                  the caps, the spend) · ledger · redact · drafts (Write With AI's shared guard
│   │                  and availability) · structured · transcription (Groq, then
│   │                  Gemini, then the browser's captions) · catalogue (a provider's model list,
│   │                  sorted into what the ERP uses) · actions (every AI feature, registered under
│   │                  its job) · jobs (each action's chain and each model's state, AI Control) ·
│   │                  prices (what a step is charged at, in naira) · skips (a provider skipped until
│   │                  its quota resets) · vendors/{http, gemini, groq, openai, anthropic, deepseek,
│   │                  stub} · prompts/*.md · engine/{index (createEngine), turn (the rounds with the
│   │                  model, the read cap, the forced answer, the correction and the rescue), cards (a
│   │                  card's rules: fields, confirm classes, expiry, states), pane (Sources and Overview
│   │                  from a turn), content (what of a read goes back to the model), matrix (the test
│   │                  cases a registry implies), errors}: the Praxis AI Engine, pure, gate 24
│   │                  (docs/guides/praxis-ai.md §6.14) · assistant/{orchestrator (the adapter: one
│   │                  question, the reads and summaries as tools, the actions offered, the screen
│   │                  context), answer (what the screen shows; the card drafted)} (M10)
│   ├── push/          web-push · vapid (the environment's key pair) · payload (brought forward from M6)
│   ├── calendar/      ics
│   ├── maps/          geoapify.service (the address search, a pinned point's nearest address and the
│   │                  map tiles, cached and kept under the provider's rate; F21, F27)
│   ├── fx/            exchangerate-api (Exchange Rates' provider: every currency against a base, daily)
│   ├── qr/            qr
│   ├── web/           links (what counts as a link, the first one's card form) · public-fetch (a page or a
│   │                  picture from the public web only: private addresses refused, size and time capped) ·
│   │                  page-card (a page's Open Graph card)
│   └── realtime/      emitter · active (who is in front of the app, for the push hold)
├── realtime/      socket
└── jobs/
    ├── queues.js · registry.js · cron-lock.js · report.js (whether each scheduler is on time, what each queue holds)
    ├── handlers/      one file per queue (table in §5.15)
    ├── schedulers/    one file per recurring job
    └── loops/         long-running loops (mail-idle, outbox-wake)
```

---

## 5 · Modules, milestone by milestone

### 5.1 The shape every module follows

```
src/modules/<name>/
  <name>.routes.js          staff routes   { basePath, surface: "staff", router }
  <name>.public.routes.js   public routes  { basePath, surface: "public", router }   only if it has any
  <name>.controller.js      req/res only. Never calls the repo
  <name>.service.js         business rules, transactions, emit(), numbering, documents.generate()
  <name>.repo.js            parameterised SQL, honours req.scope. Never emits
  <name>.events.js          event keys it emits + outbox handlers it registers
  <name>.ai.js              AI read manifest (§7.6), or `// ai:none <reason>` in the controller
  <name>.search.js          ⌘K provider, or `// search:none <reason>` in the controller
  <name>.views.js           where its records wait inside the screens they open on (a switch's side, a chip), only where it has any
  <name>.library.js         the documents it gives the Document Centre's Library, only where it has any (docs/guides/document-centre.md §6.2)
  <name>.import.js          importer, only where records arrive from spreadsheets
  <name>.<topic>.js         the module's own rule files (lifecycle, calc, scoring…)
  <name>.test.js            unit tests beside the code
packages/contract/schemas/<name>.js   every request and response shape of the module
```

Aggregator modules (`ess`, `workspace`, `partnership_analytics`) read through other modules'
services and have no repo of their own.

### 5.2 Permission keys

The staff app was approved with **15 modules** (MILESTONES §18); those, and the keys added since
(`ai_control`, `system_health`, `integrations`, `documents`), are the permission keys in
`shared/access/access.catalog.js`. A backend module declares which key guards it.

| Permission key | Backend modules |
|---|---|
| `home` | `dashboard`, `alerts`, `reports` |
| `workspace` | `workspace`, `tasks`, `projects`, `calendar` |
| `ess` | `ess` (always `own` scope) |
| `community` | `community`, `announcements` |
| `mailbox` | `mailbox` |
| `documents` | `library` (the Document Centre: each document is listed only for a reader the vault lets open it, so the grant opens the screen and never a file; `docs/guides/document-centre.md`, seed `10590`) |
| `people` | `organisation`, `attendance`, `devices`, `worksites`, `leave` |
| `performance` | `goals`, `targets`, `kpis`, `reviews` |
| `queries` | `queries`, `query_rules`, `sanctions` |
| `recruitment` | `vacancies`, `candidates`, `assessments`, `interviews`, `offers`, `onboarding`, `employment_contracts`, `talent_pool` |
| `payroll` | `payroll`, `payslips`, `salary_structure`, `deductions`, `statutory` |
| `partnerships` | `partners`, `partner_pipeline`, `leads`, `interactions`, `proposals`, `agreements`, `partnership_analytics` |
| `expenses` | `expenses`, `requisitions`, `disbursements`, `budgets`, `expense_categories` |
| `knowledge` | `knowledge` (SOPs; a department's head, or the `sops.manage` capability, writes them), `policies` (with the `policies.manage` capability for writing them), `training` (with the `training.manage` capability for building and assigning courses; ESS · My Training is the person's own) |
| `praxis_ai` | `assistant` |
| `ai_control` | `ai_governance` (AI Control: chains, prices, caps; `docs/guides/ai-control.md`) |
| `settings` | `identity`, `access`, `audit`, `settings`, `notifications`, `workflow`, `documents`, `imports`, `users`, `security`, `templates`, `signatures`, `search`, `maps` |

Two Settings tabs have a key of their own instead, granted only to the Implementation Team and the
System Administrator (the CEO passes): `system_health` for Status, Performance and Faults
(`system_health` module, seed `9190`) and `integrations` for Integrations (`integrations` module,
seed `9290`).

The settings modules that every user touches (`identity` login, own `notifications`, own `documents`,
`search`, the address search in `maps`, the requests waiting on them in `workflow`) check ownership,
not the `settings` grant.

**Capabilities.** A capability is a named authority inside a module that its six actions cannot
express: Home's `view` opens Home to every employee, `home.team` opens its Team tab to the people
who manage others. Every module owner applies the same rule to their own (TB, 17/10/2026):

1. **Code** `<area>.<authority>`: two lower_snake segments, where `<area>` is the module key or a
   named part of the module (`alerts`, `announcements`). Settings · Roles & Permissions saves no
   other shape.
2. **Declared once**, in `src/shared/access/access.catalog.js` `CAPABILITY_CATALOG`: the code, its
   module (a key from the table above), a Title Case label and a one-sentence description.
3. **Seeded** by the milestone's reference seed, inserted only when absent, with the catalogue's
   label as its `name` and the roles that hold it by default (the `0449` pattern, MIGRATIONS §9).
   A person changes who holds it on Settings · Roles & Permissions; a re-run never overwrites that.
4. **Checked on the route after the module grant**: `requirePermission("home", "view"),
   requireCapability("home.team"), controller.team`, or `requireAnyCapability([...])` when any of
   several will do. The grant sets the record scope; the capability sets none. `route()` refuses a
   capability checked before the grant, and `middleware/rbac.js` an uncatalogued code, at boot.
   The CEO holds every capability.
5. **Exposed** on `/me` as `capabilities`, and **mirrored** wherever a screen is shown or offered:
   `app/src/shell/access.ts` (`hasCapability`) for the menu and the screens, and
   `src/shared/search/screens.js` (`tabVisible`) for ⌘K. A tab may show its locked state instead of
   hiding (Home's Team, Alerts and Reports, home.md §10.1); ⌘K still offers only what the reader may use.
6. **Listed** in the module guide's **Capabilities** header row, with who holds it.

`check/capabilities.js` fails a code the code checks that the catalogue lacks, a catalogued code no
reference seed inserts, and a seeded code the catalogue lacks. BACKEND_GUIDE §5 has the steps.

| Capability | Module | Allows | Held by default (and the CEO) | Seed |
|---|---|---|---|---|
| `home.team` | `home` | Home's Team tab: who is in today and the team's figures | Implementation, Operations & People, Management, Head of Department, Line Manager | `1199` |
| `home.reports` | `home` | Build, schedule, run and receive reports | Implementation, Operations & People, Management, Head of Department, Line Manager | `1199` |
| `alerts.clear` | `home` | Clear or dismiss an alert, of a rule whose `permission_key` the person also holds | Implementation, Operations & People, Management (`0449`); Head of Department, Line Manager (`1199`) | `0449` |
| `alerts.manage` | `home` | Create, change and switch off alert rules | Implementation, Operations & People, Management | `1199` |
| `announcements.post` | `community` | Post announcements and track who has read them | Implementation, Operations & People, Management | `0449` |
| `mailbox.signature` | `mailbox` | Configure Signature: the company's signature links and what shows on everyone's email signature | Implementation, System Administrator | `1129` |
| `queries.configure` | `queries` | Write the query rules, the consequence chain and the letter templates (`docs/guides/queries.md`) | Implementation, Operations & People | `3190` |
| `partnerships.configure` | `partnerships` | Configure Partnerships: the categories with their agreement templates, delivery checklists and custom fields, the pipeline's stages and lists, the proof points and the saved proposal templates (`docs/guides/partnerships.md`) | Implementation, Operations & People | `7190` |
| `partnerships.money` | `partnerships` | See Commission and Returns: see and enter commission, the merchant's take and returns, and import returns | Implementation, Operations & People, Management; General Management through their department (in code) | `7190` |
| `expenses.finance` | `expenses` | Run Expenses: group approved requests into requisitions, record disbursements, set budgets and manage the expense categories (`docs/guides/expenses.md`) | Implementation, Operations & People | `8100` |
| `payroll.configure` | `payroll` | Configure Payroll: switch the advanced option on or off, set the pay day and the bank rule, and enter the statutory rates, bands, salary grades and pay components (`docs/guides/payroll.md` §8) | Implementation, Operations & People | `6099` |
| `sops.manage` | `knowledge` | Manage SOPs: write, publish and archive any department's SOPs; a department's head writes its own without it (`docs/guides/knowledge.md` §6.2) | Implementation, Operations & People | `10490` |
| `training.manage` | `knowledge` | Manage Training: build, publish, assign and archive courses, and see everyone's progress and certificates (`docs/guides/knowledge.md` §8) | Implementation, Operations & People | `10490` |
| `documents.manage` | `documents` | Manage Documents: the Document Centre's Categories tab (categories and who sees each), and edit, replace and archive every company document (`docs/guides/document-centre.md` §8) | Implementation, System Administrator, Operations & People | `10591` |

### 5.3 M0 · Foundation · GE, LA · 9 to 19 Oct

| Module | Files beyond the template | Does |
|---|---|---|
| `identity` | | Login, refresh, logout, me, sessions, known devices |
| `security` | `.mfa` (TOTP codes, recovery codes), `.passkeys` (WebAuthn), `.pin`, `.challenge` (single-use tickets), `.signin` (what `identity`'s sign-in calls) | Each person's two-step sign-in, passkeys and PIN, the fresh-sign-in check, Reset Two-Step (`docs/guides/identity.md`); came forward from M9 (TB, 16/10/2026) |
| `access` | | Roles created, edited and deleted with their grants, record scope, field visibility and capabilities; the matrix; two-step required by role (`docs/guides/foundation.md` §6.3) |
| `audit` | `audit.events.js` (the Excel export, made in the worker and downloaded where it was asked for) | Audit ledger read at 25 with filters, the summary, masked per reader |
| `organisation` | `employee.import.js` (the staff importer), `employee-360.service.js`, `employee.rent.js` (a person's declared rent for each tax year, for payroll's rent relief: saved with its evidence and its picked address, the year's share pro-rated by the months it covers, `docs/guides/payroll.md` §13.1 item 41), `manager-text.js` (the Line Manager cell of a sheet, read once), `org-chart.layout.js` (Download PDF's drawing: the tree laid out in millimetres for its template, in the request; the pdf-render job draws it and the screen downloads it), `organisation.cards.js` (what Praxis AI's People cards name, re-check and run: Add Employee, Save Record, Save Line, departments and open roles, through this service in a transaction of their own, `docs/guides/praxis-ai.md` §6.11) | Departments, employees, reporting lines and vacant seats; the staff register and the employee 360; the bounded reporting tree behind Org Chart and Organogram, and its PDF. People · Departments (`app/src/features/people/Departments.tsx`, tested by `Departments.test.tsx`): set heads, moves, merge, retire and delete, with lines and the head's role following the head (migration `2600_department_management.sql`; `docs/guides/organogram.md` §6.1), tested by `tests/integration/departments.test.js` |
| `settings` | `settings.security-rules.js` (session length, idle lock, password minimum within the `.env` floor); `settings.appearance.js` (M9) | Organisation profile, working week, holidays, numbering schemes, the security rules, everyone's sessions and failed sign-ins (`docs/guides/foundation.md` §6.4) |
| `notifications` | `notifications.push.js` (web push to a person's devices), `notifications.reminders.js` (the reminder engine, Approvals Waiting, Probation Ending and the daily digest), `notifications.rules.js` (Settings · Notifications: the company's rule per notice and its reminders) | Caller's own inbox, preferences, quiet hours, digest and devices; Settings · Notifications (`docs/guides/notifications.md`) |
| `workflow` | `.search` (approval flows) | My Approvals and its count, one request, approve, reject, request changes, withdraw, reassign; Settings · Approvals (flows saved as new versions); the leave flow (`0499`) |
| `search` | routes and controller only | `GET /search`, ⌘K: screens, actions and every module's records (`shared/search`; `docs/guides/foundation.md` §6.7) |
| `maps` | `maps.service.js` (the places-name job's naming), `maps.events.js` (`place.named`) | `GET /maps/search` (the address search behind every address field, signed places, from the second character), `/maps/pin` (a pinned point's nearest address, signed), `/maps/tiles` (the map's tiles, signed in); every address is kept by its owner through `shared/places` (`services/maps`; `docs/guides/addresses.md`, F27) |
| `documents` | | Upload, download, versions, generated documents |
| `imports` | | Generic import API: upload, map, preview, commit, report, revert |
| `user_guide` | `.chapters` (the chapters read from `docs/manual`, and the public chapter with its pictures, kept apart from staff access for `.public.routes`), `.search` (⌘K's User Guide group, ranked by the guide's search), `.meaning` (the meaning index: `sync` for the `user-guide-index` schedule, a search's vector and nearness), `.repo` (`user_guide_passage`, migration 0510), `.events` (`user_guide.indexed`, the spoken search's document type), `.ai` (`guide.search` for Praxis AI); prompt `services/ai/prompts/guide-answer.md` | Knowledge Hub · User Guide: `docs/manual` read through `packages/contract/guide.js` and cut to each reader down to the step, its pictures behind the same check; its search by words and meaning (`packages/contract/guide-search.js`), an answer on the Fast job and a spoken search (`docs/guides/user-guide.md`; brought forward from M11, JBS Praxis, 25/10/2026); tested on the real chapters by `tests/integration/user-guide.test.js`. `.public.routes` serves the public chapter (`kind: public-help`) and its pictures at `/api/public/v1/help`, read by the public site's Help, `public-app/src/pages/Help.tsx` (§6.11) |

### 5.4 M1 · Core Operations & Employee Management · TB, LA, AJ, GE · to 19 Oct

| Module | Owner | Files beyond the template |
|---|---|---|
| `dashboard` | TB | `kpi-catalog/{index, shared, guards, eligibility, resolve}.js`, `kpi-catalog/tiles/{people, work, business, finance}.js`; `sources/`, one adapter per owning module of a later milestone (docs/guides/home.md §4.1): `tasks.source.js`, `calendar.source.js`, `goals.source.js`, `reviews.source.js`, `vacancies.source.js`, `payroll.source.js`, `partners.source.js`, `expenses.source.js`, `budgets.source.js`; `.layout` (the sections each Home view draws beside its cards), `.activity` (Activity Today: the allow-list of events and who may see each), `.team` (the Team tab: its four cards, today's roster and Attendance This Month in the reader's home scope, and the assistant's team.today) |
| `alerts` | TB | `.metrics` (the metric registry: what each of the seven metrics reads, from which module, about whom, a batch at a time; and the rules the system keeps for the Attendance policy's five consequence rules), `.sweeps` (the 06:00 sweep) |
| `reports` | TB | `.sources` (the source registry: each source's module, grant, filters and columns over its own screen's query, gathered page by page as the reader, at most 2,000 rows a table; and the two personal exports, the reader's own Overview and their My Workspace · Analytics with the period they pressed for, never offered on the form), `.schedule` (a schedule's next slot in Lagos from its recurrence rule, start day and time), `.generate` (each run's file built as its recipient, PDF or XLSX: a schedule's emailed once it exists, one somebody pressed for downloaded where they pressed; skipped or failed with why), `.files` (a report's tables as the PDF's variables and the XLSX workbook, day-first and in Naira) |
| `attendance` | LA | `.rules` (wall clock, working week, the day worked out), `.lateness`, `.clock-guard`, `.geofence` (the location verdict: a reading judged with its accuracy), `.reconcile` (the day recalculated, exceptions decided, the day-close, leave granted later re-projecting a closed day), `.export` (the month and the register as workbooks), `.calendar` (the policy's rules, the worksite or approved home, and the shift for a date), `.policy-type` (the Attendance policy as a rules policy: the rules shown, their sentences, the lines a change is listed by; registered with `policies`), `.home` (home locations of staff who work from home: sent, decided, read), `.requests` (work location requests made before PR 4: withdrawn or cancelled, settled from their approval, read), `.assignments` (field assignments made before PR 4: cancelled, someone taken off, read), `.sites` and `.sites.repo` (temporary sites: added from Home for approval or by People in force, withdrawn, cancelled, someone taken off, settled from their approval, the flags a late approval covers, a person's zone on a site's day, read), `.check-ins` (check-ins at each stop on a temporary site's day: matched, flagged, read), `.schedule` (a person's work schedule from a date: set, the week and a day's shift read), `.clock-watch` (the reminder to clock in, reminders to clock out from the shift's end and the System Clock-Out, every 5 minutes), `.rules-engine` (the Attendance policy's five consequence rules counted per person, each breach recorded and emitted), `.pay` (pending deductions and overtime priced from the monthly gross: settled with the day, waived, confirmed or cut, and overtime approved beforehand), `.roster` (Home's read of a day on this module's records and the register's rules: summary, page, personal), `.auto-query` (M3, GE: what the query rules count, a person's late, absent, missing clock-out and unknown device days in a window), `.analytics` (M2, empty until then) |
| `devices` | LA | `.guard` |
| `policies` | TB | `.types` (the rules types the code knows, each registered by the module that enforces it), `.tidy` (Tidy With AI: a layout-only suggestion, its words held to the original), the PDF `templates/documents/policy.html`, the prompt `services/ai/prompts/policy-tidy.md` (docs/guides/policies.md) |
| `worksites` | LA | |
| `leave` | AJ | `.balance` (the dates and allowance rules), `.clash` (who else in the department is away); requests open the `leave.approval` flow, decided in `workflow` |
| `ess` | AJ | `.profile`, `.earnings`, `.attendance`, `.documents`, `.leave`, `.queries` (M3, GE) (aggregator: the caller's own, through each module's service), `.export` (Download My Data: the person's data as a workbook, built in the worker, downloaded where it was asked for, removed a day later) |
| `community` | GE | `.presence`, `.recognition` (A19), `.celebrations` (A20), `.links` (link cards: fetched once per address and kept for a week, their pictures in the vault) |
| `announcements` | GE | `.ai` (Praxis AI's Publish Announcement and Save Announcement cards; its read is `community.ai.js`'s) |
| `mailbox` | GE | `.ai` (no read, one action: `mail.send`, a mail the assistant wrote and the person sends, docs/guides/praxis-ai.md §6.11), `.search` (owner only), `providers/imap-smtp.provider.js`, `threading`, `folders`, `autodiscover`, `compose`, `visible`, `binding/` (M7); `signature/` (docs/guides/mailbox.md §3): `signature.resolve` (the model from records), `signature.html` (the full signature and the slim line, HTML and text), `signature.glyphs` (the pin and the service marks), `signature.images` (the pictures, inline and stored once), `signature.place` (where it goes in a message), `signature.repo`, `signature.service` (the tab, Configure, the preview and the send-time bake), `signature.test`; `.assist` (Write With AI, Tidy Up, Dictate and Summarise Thread, M10's mail AI brought forward: the conversation read, contact details shielded, every answer held to ready to send, summaries kept; docs/guides/mailbox.md §1.1), the prompts `services/ai/prompts/mail-{draft,tidy,summary,dictation}.md`, `migrations/10300_mail_thread_summary.sql`; on screen `app/src/features/mailbox/Assist.tsx` (the AI step inside the composer and the Summary card) |

Shared pieces first filled in M1: `middleware/upload`, `shared/files`, `shared/documents/vault`,
`services/media/image-pipeline`, `services/media/av-pipeline` (voice notes), `services/media/pdf-pipeline`
and `services/web` (Staff Community's PDF previews and link cards), `shared/geo`,
`shared/alerts`, `shared/spreadsheet` (exports), `realtime/socket` (presence),
`shared/documents/exports` (every Export and Download button's file: reserved in the request, made
in the worker, downloaded on the device that asked, removed a day later; `docs/guides/foundation.md` §6.12),
and `shared/documents/docx` (a Word file from plain text, made in the worker as an export: My Notes'
Download Word, M10, `docs/guides/knowledge.md` §6.13), and `shared/documents/chart` (the one place a document draws
a chart: SVG from its numbers, every label escaped, the colours read from `tokens.css`, printed by the
renderer's chart block; Praxis AI's Download PDF, M10, `docs/guides/praxis-ai.md` §6.19 item 8).

Templates first filled in M1: `templates/documents/report.html` (a report run, landscape, its RPT
number on it), `templates/documents/policy.html` (a policy version on the letterhead with its signatures) and `templates/email/scheduled-report.html` (a schedule's file attached);
`templates/documents/org-chart.html` (Download PDF: the whole organogram on one page sized to it).
Filled in M0 with Settings · Notifications: `templates/email/digest.html` (each person's daily digest
of what arrived unread in the last day; `docs/guides/notifications.md` §6).

Attendance's clock fixes (PR 2, `docs/guides/attendance.md` §1.2): `migrations/1380_attendance_rejected_punch_slot.sql`
(`attendance_event.slot` and the unique index a slot at a time: a punch People reject frees its slot),
`seeds/reference/1397_seed_attendance_location_unclear.sql` (the `location_unverified` label reads
Location Unclear), and the feature's one location reader, `app/src/features/attendance/location.ts`
(the clock's punch, Check In and the home: up to ten seconds, the best fix, always ending, and the fix
for this device), tested in `app/src/features/attendance/location.test.ts`.

**M1 mailbox rule:** cut the five `require` lines into triage, binding and assist before anything else
(MILESTONES §6.5). `mailbox/binding/` stays empty until M7.

### 5.5 M2 · Productivity & Performance · AJ, TB, GE · 20 to 23 Oct

| Module | Files beyond the template |
|---|---|
| `tasks` | `.audience` (reporting line scope), `.auto-query` (M3, GE: what the query rules count, a person's tasks overdue in a window, and who had one due yesterday), `.recurrence`, `.reasons` (Why Late's reasons, kept by holders of `workspace.late_reasons`; migration `2510_task_late_reasons.sql`, seed `2590_seed_workspace_reasons.sql`); the screens' board in `app/src/features/workspace/TaskBoard.tsx` (Tasks and a project's page) and Late Reasons in `LateReasons.tsx` |
| `projects` | the template only (`.routes`, `.controller`, `.service`, `.repo`, `.events`, `.search`, `.ai`); migration `2500_workspace_projects.sql`; the screen in `app/src/features/workspace/Projects.tsx`, tested by `Projects.test.tsx` |
| `calendar` | invitations by email from `.events` (`templates/email/calendar-invite.html`, `services/calendar/ics`); migration `2520_calendar_invitations.sql` |
| `workspace` | `.today`, `.analytics` (aggregator; its Export is a run of Home's reports engine, `reports.sources` `workspace_analytics`, through `reports.service` `exportPersonal`, each run keeping its period: migration `2530_home_report_run_filters.sql`), `.week` (My Week, Team This Week and Tidy With AI, Performance PR 4), `.events` (`week.summary_saved`); the screens' commitment and week parts in `app/src/features/workspace/` `Commitment.tsx` and `Week.tsx` |
| `goals` | `.periods` (quarters and their rounds' deadlines in business days), `.authority` (who sets which goals: the CEO, `goals.company`, `goals.function` and the function's head), `.plans` (one plan per function per quarter), `.okrs` (objectives, key results, Report Month, Confirm Score and the workbook import's writes), `.cascade` (codes G1 and the roll-up), `.trace` (key result → company key result → organisational goal), `.approval` (the plan and target change completions: `performance.plan`, `performance.target_change`, and `performance.plan_change` for a request to unbind a binding plan and an unbound plan's changes, §6.22: migration `2320_performance_plan_unbind.sql`, seed `2321_seed_plan_change_flow.sql`, tested by `tests/integration/performance-plan-unbind.test.js`; who a plan awaiting approval is with, `PlanDetail.approval`, and who the engine tells at each stage: `tests/integration/performance-plan-stage.test.js`), `.workbook` (MyCity's OKR workbook as it is kept), `.import` (`okr_workbook`), `.analytics` (Performance Analytics, PR 5); set and changed on screen (quarters with their rules, goals, objectives and key results, Set Target) tested by `tests/integration/performance-goals-edit.test.js`; `GET /performance/departments` (the departments a reader's Department and Function filters offer, in their `performance` scope) tested by `tests/integration/performance-departments.test.js`; the Goals screen's parts in `app/src/features/performance/` `Quarter.tsx` (Set Up Quarter and Edit Quarter) and `KeyResultForm.tsx` (New and Edit Key Result, Set Target), tested by `Goals.test.tsx` (which also holds that Staff are offered none of New Goal, Report Month and New KPI, and which functions Report Month lists) `.visibility` (who reads what of the OKR tree: a reader's reach, as SQL for every read, JBS Praxis, 28/10/2026, `docs/guides/performance.md` §6.23), `.share` (sharing an organisational goal or a company objective with all staff or departments, §6.24); the screens' `Share.tsx` in `app/src/features/performance/`, tested by `performance-goal-scope.test.js` and `Goals.test.tsx` |
| `targets` | `.weights` (sections and the contribution check), `.progress` (automatic lines, PR 3), `.commitments` (commitments and their approval, PR 4), `.import` (`scorecards`); agreement and its reminder in `.service` |
| `kpis` | `.import` (`okr_kpis`); the units in use `GET /performance/kpis/units`; its rules (the target's wording required, the actual required for Met and Not Met) tested by `kpis.test.js`, and on screen by `app/src/features/performance/Kpis.test.tsx` (New KPI, the Unit field, Record Actual, Edit KPI and a KPI's row on Report Month); the Unit field is `ComboField` in `packages/ui/src/form/` |
| `reviews` | `.auto-query` (M3, GE: what the query rules count, a person's months closed rated Below), `.cycle` (monthly rounds, `review-cycle-open`), `.sequence` (self first, A17, and the stages), `.pip` (improvement plans), `.pdf` (`templates/documents/review-summary.html`), `.dictation` (A18); migration `2300_performance_reviews.sql` (status CHECKs, the second level, corrective actions) and `2310_performance_review_withdrawn.sql` (Score Without Check-In's reason, the Withdrawn status); tested by `tests/integration/performance-reviews.test.js`; on the in-browser mock in `app/src/api/mock/{data,modules}/reviews.ts` |
| `ess` | `.performance` (My Performance and the check-in, PR 3) |

The files each Performance pull request fills are listed in `docs/guides/performance.md` §12 (Files by
PR); a file still empty says which PR fills it there.

Shared first filled: `shared/time/recurrence`, `services/calendar/ics`, `services/ai`
(`llm.service`, `transcription`, prompts `review-cleanup.md`, `review-dictation.md` and `week-summary.md`).

Migration `2540_goal_share.sql` (sharing a company goal: `goal_share`, `goal_share_department`) and the
reference seeds `2541_seed_goal_view_all.sql` (the capability `goals.view_all`) and
`2542_seed_goal_plan_operations.sql` (the plan's three capabilities for Operations & People); integration test
`tests/integration/performance-goal-scope.test.js`.

Migration `2400_performance_commitments.sql` (Performance PR 4: a rescope's reason on the task, a task
pointing at a task for a recovery). Integration tests `tests/integration/performance-commitments.test.js`
and `performance-commitments-seed.test.js` (the staging seed).

### 5.6 M3 · Queries & Consequence Management · GE · 26 to 30 Oct

| Module | Files beyond the template |
|---|---|
| `queries` | `.visibility` (a manager sees only queries they raised), `.response`, `.escalate`, `.assist` (Write With AI on Raise a Query, prompt `services/ai/prompts/query-draft.md`; on screen `app/src/features/queries/WriteWithAi.tsx`, shared with the letter editor), `.signature` (My Signature: drawn once on Letter Templates, kept through the vault in `letter_signature`, migration `3050`) |
| `query_rules` | `.evaluator` (outbox subscriber: N events in a window), `.ai` (Save Rule as a Praxis AI card for holders of `queries.configure`) |
| `sanctions` | `.chain` (workflow definition), `.fines` (pending deduction for M6), `.letters` |
| `templates` | Editable letter templates (M3), mail templates (M5); `.assist` (Write With AI on the letter editor, prompt `services/ai/prompts/letter-draft.md`), `.ai` (Add Letter and Save Letter as Praxis AI cards, a letter's own {{ names }} passing the card's guard) |

Shared first filled: `shared/rules/window-counter`, `shared/documents/generate`,
`shared/templates`. Templates: `query-letter`, `caution-letter`, `warning-letter`,
`suspension-without-pay-letter`, `termination-letter`,
`salary-deduction-letter` (the letter a fine sends, purpose `fine`).

### 5.7 M4 · Recruitment End to End · GE · 2 to 13 Nov

| Module | Files beyond the template |
|---|---|
| `vacancies` | `.public.routes` (careers list, vacancy by slug, Apply link), `.careers` (the careers page's allow-lists, no staff auth), `.lifecycle` (DRAFT, OPEN, PAUSED keeps the link, CLOSED; the board's stages and How We Hire), `.slug`, `.draft` (Write With AI: `jd-draft`, `screening-questions`; New Vacancy's interview: `vacancy-follow-ups`, prompt `services/ai/prompts/vacancy-follow-ups.md`, and its plain draft when the AI cannot write one), `.questions` (Apply questions and interview traits), `.ai` (reads; New Vacancy and Save Vacancy cards), `.matrix` (Recruitment's scope probes for the AI access matrix); the staff screens in `app/src/features/recruitment/`, one file per tab (`index.tsx` routes only): `Vacancies.tsx` with `VacancyInterview.tsx` (New Vacancy's ten questions, tested by `VacancyInterview.test.tsx`) and `VacancyForm.tsx` (the editor it opens, and Edit Vacancy), `VacancyQuestions.tsx` (Questions and Scorecard), `CareersSettings.tsx` and `CandidateEmails.tsx`; `Candidates.tsx` (the board, Invite to Apply, Screen With AI) and `CandidateSheet.tsx`; `Assessments.tsx` (library, sittings, Mark Answers) and `AssessmentQuestions.tsx`; `Interviews.tsx`, `MyCard.tsx` (the blind card) and `ScheduleInterview.tsx`; `TalentPool.tsx`; `Analytics.tsx` (the tab's charts: the funnel and screening scores); M5's `Offers.tsx` (on the contract, with `OfferForm.tsx`, New and Edit Offer; `OfferSign.tsx`, Sign for the Company; `OfferSettings.tsx`, the Offer Signatory and the standard letter; its mock `app/src/api/mock/modules/offers.ts`, which also answers the offer's approval through the workflow routes) and `Onboarding.tsx` (on the contract, with `OnboardingCase.tsx`, one case, and `OnboardingSettings.tsx`, the Checklist, Plans and Standard Contract; its mock `app/src/api/mock/modules/onboarding.ts`); `shared.tsx` (labels, pills, refusals); each tab's `*.test.tsx` on the mock, sharing `testKit.tsx`. The mock is `app/src/api/mock/modules/recruitment.ts` (bodies checked by the contract's schemas) with its fixtures in `app/src/api/mock/data/recruitment.ts` |
| `candidates` | `.public.routes` (apply, write only) and `.apply` (its service, no staff auth), `.pipeline` (the moves, entity_state_history; Offer and after set only through the service's `advanceIn`, `offerEndedIn` and `hireIn`, which M5 calls), `.screening` (the estimate, provisional flag), `.score` (Score With AI and Screen With AI, `cv-screen`, from the outbox), `.scorecard` (A10 weights), `.sla` (days at stage), `.mail` (the candidate emails it sends), `.emails` (Candidate Emails, the editor, M5's three mails included), `.retention` (CVs left on Apply links that ended without an application, removed nightly by `jobs/schedulers/apply-cv-purge`), `.ai`, `.search` |
| `assessments` | `.public.routes` (take, token) and `.delivery` (its service, no staff auth), `.authoring` (the library, export and import, Suggest With AI), `.service` (sittings: send, Send to Candidates, marks, cancel), `.timer` (the server's clock and how a sitting ends; `jobs/schedulers/assessment-expiry`), `.scoring` (points sealed in `answer_key_enc`), `.mail` (assessment-invite, the link made after commit), `.ai`, `.search` |
| `interviews` | `.panel` (the card, blind until the round closes; the predicate is `.repo` BLIND), `.consolidate` (Close Round, the report and the Interview Assessment Form), `.schedule` (schedule, reschedule, cancel, the calendar entry and the candidate's ICS), `.notes` (Tidy With AI), `.reminders` (`jobs/schedulers/interview-reminders`), `.service` (the sheet), `.ai`, `.search` |
| `talent_pool` | `.service` (Add to Pool and renew, Invite to Apply through candidates `inviteIn`, Remove, Export), `.retention` (24 months then purge, `jobs/schedulers/talent-pool-purge`; moved from M5, decided by TB, owned by GE), `.ai`, `.search` |

Shared first filled: `shared/tokens`, `middleware/public-token`, `services/media/scan` (ClamAV),
`shared/state/state-history`. Prompts: `jd-draft`, `cv-screen`, `screening-questions`,
`assessment-questions`, `interview-notes-cleanup`. Gate 19 switches on.

### 5.8 M5 · Offers, Documentation & Onboarding · AJ, GE · 16 to 20 Nov

The design is `docs/guides/offers.md`; the build plan and its log `docs/handoff/m5-offers-onboarding.md`.

| Module | Files beyond the template |
|---|---|
| `offers` | built in M5 PR 3: `.service` (New Offer with the score snapshot, a draft's edits, Submit for Approval on `recruitment.offer`, the approval settled from the outbox, the company's signature, Send and Resend, Withdraw, Not Progressing, the signatures hooks, the Offers settings), `.render` (one set of values and one Markdown renderer for the record, the signing page and the PDF), `.repo`, `.events` (the `offer_letter` doc type, `defineSignable("offer")`), `.routes`, `.controller`, `.ai` (New Offer as a card), `.search`; mail `offer-sent`. No public routes and no expiry job of its own: signing is `signatures`' page, and `signature-reminders` ends a lapsed offer's request, which expires the offer. The screens (M5 PR 4) are Recruitment · Offers in `app/src/features/recruitment/` (§5.7's row) and the public Sign Offer and Verify Document, `public-app/src/pages/SignOffer.tsx` and `Verify.tsx` |
| `signatures` | built in M5 PR 2, shared with M7: `.service` (`defineSignable`, `requestIn`, `signAsStaffIn`, `endFor`, the signing page's steps), `.code` (the six-digit email code), `.public.routes` (`/sign/:token` and its code, sign, decline and document; `/verify/:ref`, `/verify/t/:token` and its document), `.certificate`, `.signed-pdf` (sealing from the outbox: the sealed copy, its artifact hash, the copies mailed), `.verify` (two verdicts), `.events`, `.repo`; `jobs/schedulers/signature-reminders` ends lapsed requests; mails `signature-code`, `signature-completed` |
| `onboarding` | M5 PR 5 opened the hire's case (`openCaseIn` in the acceptance transaction); PR 6a built it to the documentation gate: `.service` (cases, verify and reject, reference checks, Send Reminder, `checkGateIn`), `.checklist` (the gate's rules and the Checklist settings), `.plans` and `.sop` (the Plans settings, an SOP in force), `.upload` (the hire's Upload Documents page and its link, mailed as `onboarding-documents`), `.public.routes` (`/onboard/:token`), `.routes`, `.controller`, `.repo`, `.events`, `.ai` (a read, the settings `not_offered`), `.search`, `.test`; `migrations/5050_onboarding_plans.sql`, `seeds/reference/5399_seed_new_joiner_list.sql`, `tests/integration/onboarding.test.js`. PR 6b took it to hired: `.service`'s `dispatch` (the start date, the plan's steps copied onto the case with their owners, overdue steps reminded once; run by `jobs/schedulers/onboarding-dispatch`), Mark Step Done, Complete Onboarding (the company email, the login invited, `candidates.hireIn`) and Withdraw; `migrations/5060_onboarding_step_reminders.sql`. The audit of #122 (12/11/2026): `migrations/5070_offer_employment_type.sql` (offers), `5080_contract_hire_name.sql` (employment contracts), `5100_onboarding_guarantor_form.sql`; the screens' tests `app/src/features/recruitment/OnboardingSettings.test.tsx` and `app/src/features/people/EmployeeDocuments.test.tsx` |
| `employment_contracts` | built in M5 PR 5: `.service` (`generateIn` at the offer's acceptance, Sign for Company and Resend, `cancelIn`, the signatures hooks, the Contract settings), `.render` (one set of values and one Markdown renderer for the signing page and the PDF), `.repo`, `.lifecycle` (the four statuses and their moves), `.events` (the `employment_contract` doc type, `defineSignable("employment_contract")`), `.routes`, `.controller`, `.ai` (nothing offered: no AI drafts a contract), `.search`; mail `contract-sent` |

Shared first filled: `shared/documents/canonical` (A12), `services/qr`. Templates: `offer-letter`,
`offer-packet`, `employment-contract`, `signature-certificate`, and the offer and onboarding mails
(`offer-sent`, `offer-signed`, `contract-sent`, `onboarding-documents`, `onboarding-document-rejected`: their wording and variables are
M4's, built and edited on Candidate Emails, and M5 sends them; the five recruitment mails are M4's,
built).

### 5.9 M6 · Payroll & Notifications · TB, LA · 23 to 27 Nov

| Module | Files beyond the template |
|---|---|
| `payroll` | `.calc` (pure, no DB), `.inputs` (attendance, accepted deductions), `.run`, `.lock`, `.config.repo` (effective dated) |
| `payslips` | `.pdf` (the `payslip` and `payroll_payslips_export` document types, their variables and the calls that request the PDFs), `.breakdown` (the pay items behind a grouped line) |
| `salary_structure` | grades, placements and pay splits, read as of a day (advanced mode only, `ADVANCED_OFF` until the option is on or has been) |
| `deductions` | `.acceptance` (nothing deducts itself: accept, spread, waive, release, record and cancel an advance), `.repo` (the paged union of waiting attendance deductions, fines and advances), `.search` |
| `statutory` | `.rates` (the rows in force on a day, shaped for `payroll.calc.computeStatutory`; a version saved from a day), `.report` (the `statutory_report` document type and its request on an approved run). Off by default; every rate, band and relief is entered on Configurations from confirmed law, none in a seed |

The build plan and the file map are `docs/guides/payroll.md` (Appendix A and D), M6's only source of
truth. PR 1 (09/11/2026) filled the contract files `payroll.js`, `payslips.js` and `deductions.js` (simple
mode; `salary_structure.js` and `statutory.js` came with PR 5), migrations `6000`, `6010` and `6030`, seed
`6099` (the `payroll.run` approval, `payroll.configure`, the Unpaid flag), the definition in
`shared/workflow/definitions.js`, the capability in `shared/access/access.catalog.js`, `employer_cost` and
`account_last4` in `shared/rbac/field-mask.js`, and the four tabs (Payroll Runs, Payslips, Deductions,
Configurations: Salary Structure and Statutory are retired) in the route map, ⌘K, Coming Soon and the shell's
catalogue, with `tests/integration/payroll-schema.test.js` and `tests/unit/payroll-contract.test.js`. PR 2 filled `payroll` (the run). PR 3 (09/11/2026) filled `deductions`: the union the Payroll · Deductions tab lists, accept, spread, waive and release of a fine, record and cancel of an advance, the notices and the outbox handler that tells payroll of a fine waiting; `deductions.ai.js` (one route) and `deductions.search.js` came with it for gates 9 and 10; payroll's `.lock` gained the month locks a deduction takes (`openPeriod`, `lockRunsOf`, `lockMonths`); and `app/src/features/payroll/Deductions.tsx` (with `Deductions.test.tsx`) is the screen, on the contract, with its mock in the contract's shapes in `app/src/api/mock/modules/payroll.ts`. Tests: `tests/integration/deductions.test.js` and `src/modules/deductions/deductions.test.js`. PR 4 (`m6/payslips`, 09/11/2026) filled `payslips`: Payroll · Payslips under `/api/v1/payslips`, Email All Payslips and Download All on the run (`/payroll/runs/:id/email-payslips`, `/payslips-export`), and My Payslips' routes in `ess` (`ess.earnings.js`, under `/api/v1/ess/payslips` and `/ess/deductions`); the PDFs are requested in the run's lock. Its templates are `templates/documents/payslip.html`, `payslip-batch.html` (Download All, a page each) and `templates/email/payslip-ready.html`, tested by `tests/integration/payslips.test.js` and `src/modules/payslips/payslips.test.js`. PR 5 (`m6/advanced`, 10/11/2026) filled `statutory` and `salary_structure`: `/api/v1/statutory` (the seven items in brief, the rates, a version from a day) and `/api/v1/salary-structure` (grades, placements, a person's pay split), `/payroll/settings` (the pay day, Bank Details Required, the advanced switch and the three conventions, `payroll.configure`) and the Statutory Report on a run (`/payroll/runs/:id/statutory-report`); `payroll.calc.computeStatutory` and the pay split in Compute; migration `6020_payroll_advanced.sql` (grades, placements, pay components, statutory rates, `payslip_line.base_amount` and the employee's tax and pension numbers, written through `organisation`); `shared/db/effective-dated` gained `replace` and `addVersionSet`; the template `templates/documents/statutory-report.html`; and the screen `app/src/features/payroll/Configurations.tsx` (with `Configurations.test.tsx`), its mock in `app/src/api/mock/modules/payroll.ts` (the INTERIM `app/src/api/types/payroll.ts` is retired). Tests: `tests/integration/payroll-advanced.test.js` (labelled test rates, never law), `src/modules/statutory/statutory.test.js` and `src/modules/salary_structure/salary_structure.test.js`. PR 6 (`m6/ai-search`, 10/11/2026) filled the assistant's and ⌘K's side of payroll, with no screen: `payroll.ai.js` (the read `payroll.runs`, the summary `payroll.month`, the cards New Run, Submit for Approval and Add Adjustment, the routes "run payroll" and "turn on advanced payroll"), `payslips.ai.js` (`payslips.mine`, `payslips.list`), `deductions.ai.js` (`deductions.list`, `deductions.mine`, the cards Accept Deduction, Waive Fine and Record Advance); `payslips.search.js` gained the owner-pinned provider (a person finds only their own published payslips, opening My Payslips), the route map the types `payroll_own_payslip` and `payroll_own_deduction`, and ⌘K the New Run action. Tested on the real migrations by `tests/integration/ai-actions-payroll.test.js` (the reads and the summary masked as the screen is, each card through Confirm It's You, ⌘K, and the Submit notice by the bell, by push and by email); the contract's card schemas are `PayrollRunSubmission`, `PayrollRunAdjust`, `FineAccept` and `FineWaive`. PR 7 (`m6/screens`, 11/11/2026) built the screens on that API: `app/src/features/payroll/index.tsx` (the four tabs' switch), `PayRuns.tsx` (Payroll Runs), `PaySlips.tsx` (Payroll · Payslips) and `parts.tsx` (what they and My Payslips share), with `Payroll.test.tsx`; `app/src/features/ess/Payslips.tsx` (ESS · My Payslips) with `Payslips.test.tsx`; the mock's runs and payslips in `app/src/api/mock/modules/payroll.ts` and `payslips.ts`; and in `packages/ui` the month field `src/form/MonthField.tsx` (with `MonthField.test.tsx` and `MonthField.gallery.tsx`, in `docs/COMPONENTS.md`). PR 10 (`m6/statutory-sources`, 11/11/2026) added migration `6040_statutory_sources.sql` (each statutory version's legal source, or No Legal Source with its reason, held by `statutory_rate_source_check`), Remove Change on `/statutory/rates/:item/versions/:effective_from` and `/payroll/settings/versions/:effective_from` (`shared/db/effective-dated` gained `removeVersion`), the `statutory_source` document type for an instrument uploaded through the upload engine, and each item's source on the statutory report; Configurations gained the Source column and fields, Remove Change and Last Day of Month, and lost PAYE Basis. PR 11 (`m6/statutory-law`, 12/11/2026) reworked the engine to the law §6.16 cites: migration `6050_statutory_law.sql` (rent relief and the minimum wage as items, `payslip.taxable_pay`, `employee.nhf_contributes` and `state_of_residence`, the tables `employee_rent_declaration` and `employee_pay_to_date`); PAYE cumulative on the year to date in `payroll.calc` and `payroll.run`, a person's Prior Pay on `/statutory/employees/:employee_id/pay-to-date`, and the declared rent on `/employees/:id/rent-declarations` (`organisation`'s `employee.rent.js`); People · Employees' Tax and Pension step and the record's tab, `app/src/features/people/TaxAndPension.tsx` with `TaxAndPension.test.tsx`; and Configurations without the Conventions card, with Prior Pay in a person's sheet.

Web push, each person's preferences, `notifications.reminders` and the `settings` Notifications
screen (company rules and reminders) were brought forward to M0 by TB on 19/10/2026
(`docs/guides/notifications.md`). The daily rate divides by the working days from
`shared/time/working-week` (A22), never by a constant.

### 5.10 M7 · Partnerships, CRM & Trackers · LA, GE · 30 Nov to 4 Dec

The build plan and the file map are `docs/guides/partnerships.md` (Appendix A and D), M7's only
source of truth. PR 1 (05/11/2026) filled the seven contract files, migrations `7010` to `7040`, seed
`7190`, and mounted each module's router on `/api/v1/partnerships`, empty until its PR; the files
below beyond the template are filled, or added, by the PR named. PR 2 (06/11/2026) built Categories (#104):
`partner_pipeline.{categories,checklists,lists,fields,setup}.js` with the controller, routes, repo, service,
events, `.ai` (reasons only) and `.search` (categories); `proposals.proof.js` (proof points and their image) with
its routes, repo and events; `agreements.tidy.js` (Tidy With AI, route `POST /templates/tidy`) with its prompt
`template-tidy.md`; `templates/templates.agreements.js` (the wording of a category's agreement templates);
`shared/spreadsheet` `readDropdowns`; migration `7050` (a template's asks); the staging seed
`seeds/staging/65_partnership_setup.js`; `DocumentEditor` in `packages/ui`; on screen
`app/src/features/partnerships/Categories.tsx`, `PipelineSettings.tsx`, `ProofPoints.tsx` and `forms/`
(`CategoryForm`, `FieldForm`, `ChecklistForm`, `ListValueForm`, `ProofPointForm`, `TemplateEditor`, `TidyStep`,
`StartFromTracker`, `template-html.ts`), with its mock `app/src/api/mock/modules/partnerships_categories.ts`.
PR 3 (06/11/2026) filled `partners`, `leads`, `partner_pipeline`'s deals and `interactions`, template
files included (`.ai`, `.search`).

| Module | Files beyond the template |
|---|---|
| `partners` | `.360` (the Partner 360, renders correctly with zero data), `.dedup` (on `shared/dedup`), `.convert` (the conversion transaction, a lead's records moved to its partner), `.documents` (the Documents tab: `partner_document` rows naming the vault's, migration `7060_partnership_documents.sql`, which also drops `partner.partner_type`) (PR 3); `.import` (the tracker, PR 4); `.work` (Connect to Partner's check, names and pickers, the 360's Work tab and Next Events, the cards' partner fields; PR 5); `.views` (PR 8); `.events` registers the `partner.headquarters` and `partner.cities` place owners (PR 1) |
| `partner_pipeline` | `.categories`, `.lists`, `.fields`, `.checklists`, `.setup` (Start From Tracker) (PR 2), with the deals' rules added by PR 3: in `.lists` the stages as deals read them (the first stage, signed meanings, a lead's status from its stage, `leadStatusOf`) and in `.fields` a record's custom values checked by `checkValue` (`checkCustom`) and lists narrowed by them (`filterSql`); deals in the template `.service` and `.repo`, `.options` (a deal's priced lines), `.stages` (stage moves, their rules and history), `.health` (health and blockers), `.returns` (the `deal_return` service and its two money-gated routes) (PR 3); `.returns.import` (PR 4); `.deliverables` (a signed deal's checklist raised as tasks), `.calendar` (a signed deal's event days on its team's calendar), `.inactivity` (the follow-up of a quiet partner or lead, `partner_follow_up`, migration `7080_partner_follow_ups.sql`) (PR 5); `.views` (PR 8); `.types` was deleted with PR 2 (categories replace it); `.events` registers `deal.venue` (PR 1) |
| `leads` | `.360` (the Lead 360, renders correctly with zero data) (PR 3); a lead's status is `partner_pipeline.lists`' `leadStatusOf`, kept in step by `leads.service`; conversion is `partners.convert`; `.views` (PR 8); `.events` registers `lead.cities` (PR 1) |
| `interactions` | `.mail` (with `mailbox/binding/`, PR 8) |
| `proposals` | `.studio` (the brief, its sources and the kit's context), `.questions` (the cards, answer, skip, reshuffle), `.draft` (the jobs' work: the draft, the figure check asked once more), `.content` (validation per layout, the figure check, Build by Hand's starter), `.kit` (the design kit's HTML for web and PDF), `.charts` (the seven charts as SVG), `.send` (Send with confirmation, the link, `proposal-sent`), `.public` with `.public.routes` (the private link and its views), `.proof` (proof points, PR 2); saved templates in `.service` (PR 7). `.ai` and `.search` are PR 8's |
| `agreements` | `.generate`, `.tidy`, `.lifecycle`, `.approval`, `.signing` (calls `signatures`), `.renewals`, `.views` (PR 6; `.tidy` with PR 2); `.document-ai` (a contract or MoU attached on Praxis AI read on `agreement-document-read`, prompt `services/ai/prompts/agreement-document-read.md`: its terms and the card that files it, Record Signed Copy or Add Partner Document; praxis-ai.md §6.18, Appendix A PR 2) |
| `partnership_analytics` | `.queries` (per lead owner, A21; PR 8) |
| `signatures` (shared with M5) | built by M5 (§5.8): M7's agreements declare themselves with `defineSignable` and send with `requestIn`; the stamping is each signable's template, given the signatures by `.signed-pdf` |
| `mailbox/binding/` | `intake.service`, `mail-context.service`, `context-tabs`, `convert.service` (PR 8) |

PR 3's screens: `app/src/features/partnerships/` `Pipeline.tsx`, `Partners.tsx`, `Partner360.tsx`,
`Leads.tsx`, `Lead360.tsx` on the contract, with `record.tsx` (what both 360s are built from: the deal
with its stage switcher, and the shared tabs) and `forms/` (`parts.tsx`, the fields New Lead, New
Partner, New Deal and their edits share; `RecordForm.tsx`, Edit Lead and Edit Partner; `DealForm.tsx`,
`SetHealth.tsx`, `ContactForm.tsx`, `ConvertLead.tsx`, `ClosePartner.tsx`, `UploadDocument.tsx`,
beside PR 1's `LeadForm`, `PartnerForm`, `MoveStage`, `LogInteraction`,
`LoseLead`), tested on the mock by `screens.test.tsx`; `packages/ui/src/navigation/StageSwitcher.tsx`
(a deal's stages one press at a time, with `StageSwitcher.test.tsx` and `StageSwitcher.gallery.tsx`);
tested on the real migrations by `tests/integration/partnerships-records.test.js` (scope, money,
conversion, stage rules, health, the 360s, Home's cards). The audit after PR 3 (06/11/2026) added
`app/src/features/partnerships/filters.tsx` (the desktop filters Pipeline, Partners and Leads share:
Stage, Category, Region, Owner, Health and the filterable custom fields) and, for PR 4's importer, the
in-transaction `leads.service` `createIn`, `partners.service` `createIn` and
`partner_pipeline.returns` `saveIn`.
PR 5 (07/11/2026): `app/src/features/partnerships/WorkTab.tsx` (the 360s' Work tab and Next Events);
`app/src/features/workspace/PartnerLink.tsx` (Connect to Partner on New Task, New Project and New Event,
the Partner filter and a panel's Partner row); the mock `app/src/api/mock/modules/partnerships_work.ts`
(the link and its pickers; the Work tab's read sits with the work in `workspace.ts`); tested on the real
migrations by `tests/integration/partnerships-work.test.js`.

PR 4 (07/11/2026) added `partners.import.js` (the Partnership Tracker importer, `partnership_tracker`),
`partners.export.js` (Export on Partners, Leads and their deals in the tracker's columns, `POST
/partnerships/exports`, made by the outbox handler `partners.events` registers) and
`partner_pipeline.returns.import.js` (Partnership Returns, `partnership_returns`); Map Values in
`shared/import` (`engine.js` `valuesOf` and `setValues`, `registry.js` `mapValues`, routes `GET` and `PUT
/imports/:id/values`); on screen `app/src/features/partnerships/Returns.tsx` (the Partner 360's Returns tab)
and `forms/ReturnsForm.tsx` (Enter Returns), and `app/src/features/settings/ImportValues.tsx` (the wizard's
Map Values step); tested by `tests/integration/partnerships-imports.test.js` and
`tests/unit/partnerships-import.test.js` on the synthetic workbook
`tests/fixtures/partnership-tracker.synthetic.xlsx` (the real tracker's headers, dropdowns and value
shapes, invented organisations and contacts; the real one is never committed).

Shared first filled: `shared/dedup` (PR 3); `shared/import` gains Map Values (PR 4);
`shared/documents/render.js` its table loop if missing (PR 6). Prompts (`services/ai/prompts/`):
`proposal-questions`, `proposal-draft`, `proposal-rewrite`, `proposal-message`, `template-tidy`;
`mou-draft` is not built (an MOU is a template). Templates: `templates/documents/proposal.html` (an
agreement's wording is its category template's, built in the hub), `templates/proposals/` (the design
kit), `templates/email/` (`proposal-sent`, `agreement-sign`; the sealed copy and the code are the
signatures service's). PR 8: `partnership_analytics` (`.queries`, `.service`, `.ai` with the
summaries), `leads.views.js` and `agreements.views.js`, `proposals.ai.js` and `.search.js`,
`mailbox/binding/` (Link to Partner, `app/src/features/mailbox/PartnerContext.tsx`), migration `7120`,
the synthetic staging seed `seeds/staging/70_partnerships.js`. After the QA audit (17/11/2026): migration
`7130` (Overdue health, a deal's `non_monetary`) and reference seed `7191` (the `overdue` code).

### 5.11 M8 · Expenses & Budget Control · AJ · 7 to 11 Dec

| Module | Files beyond the template |
|---|---|
| `expenses` | `.receipt-ai`, `.duplicates` (PR 6), `.budget-check` (the budget line and Over Budget, set when a request is sent and worked out again whenever its line moves) |
| `requisitions` | none: one requisition owns many requests through `expense_request.requisition_id` |
| `disbursements` | none: the bank reference is asked for, not required (Reference Missing, no database trigger) |
| `budgets` | `.variance` (the monthly expenses report by department, project and category, Home's `expenses_monthly` source), `.search`; `jobs/schedulers/budget-threshold.js` and its handler |
| `expense_categories` | `.ai`, `.search`; no threshold (decision 1 of 04/11/2026) |

Chain for every request: requester, line manager (skipped for a line manager's own), Operations &
People, requisition, CEO, disbursed (MILESTONES §13, `docs/guides/expenses.md` §6.3).

### 5.12 M9 · Settings & Governance · TB · 7 to 11 Dec

| Module | Files beyond the template |
|---|---|
| `users` | `.invite` |
| `security` | Nothing left: `.sessions` (End Session on Settings · Security) and requiring two-step by role came forward to M0 with foundation track C (§5.3) |
| `integrations` | `.testers` (each connection's test, one per registry code); the registry, reader, state and use counts are `shared/integrations/` (§4). Brought forward by TB, 20/10/2026 |
| `settings` | `settings.appearance.js` |

Four permission layers: module, action, record scope, field. No entity layer (A2).

### 5.13 M10 · Staff Knowledge Hub & AI Assistance · TB, GE · 14 to 18 Dec

| Module | Files beyond the template |
|---|---|
| `knowledge` | SOPs (`docs/guides/knowledge.md`): `.versions` (an SOP's content, its hash and the shapes staff read: steps, screens, versions, the draft), `.draft` (Draft With AI, prompt `services/ai/prompts/sop-draft.md`); `GET /knowledge/sops/for-screen` feeds Procedures under a screen's section of the User Guide (`app/src/features/knowledge/Procedures.tsx`); the SOPs tab is `app/src/features/knowledge/Sops.tsx`; tested on the real migrations by `tests/integration/knowledge-sops.test.js` |
| `training` | Training and ESS · My Training (`docs/guides/knowledge.md`), built in M10 PR 3: `.service` (courses and their items, publishing with the publisher's signature, assignments and enrolments in one transaction, each place's task through `tasks.service` from the outbox, progress, proof and completion with the certificate's number and hash, Remind Overdue and the `training_due` reminder, joiners and leavers), `.lesson` (Draft Lesson, `training-lesson-draft`, prompt `services/ai/prompts/training-lesson-draft.md`), `.repo`, `.events`, `.routes`, `.controller`, `.ai` (reads only), `.search`; `jobs/schedulers/training-joiners`; migration `10420_training_tasks.sql` (a task may name its enrolment); tested on the real migrations by `tests/integration/training.test.js` (300 people assigned at once among them); `.certificate` (M10 PR 4: the certificate of completion drawn from `templates/documents/training-certificate.html` with Cormorant Garamond in `templates/documents/fonts/` and the proposal kit's Geist, issued from the outbox, Download Certificate, and Verify a Document for `CERT-` numbers through `signatures.verify`); migration `10430_training_certificate_facts.sql` (the name and course title a certificate states); My Notes (a person's own note on a course, `myNote` and `saveNote`, migration `10440_training_notes.sql`, the `training_note` table) |
| `assistant` | `.history` (History: conversations, turns, the month's summary, Delete Conversation, Clear History), `.suggestions` (Try Asking: a question per read, and a chart for each area by its summary), `.search` (the caller's own conversations), `.events` (audit only, the card events, and the `ai_voice_question`, `ai_history_export`, `ai_answer_export` and `ai_answer_overview` document types), `.cards` (a card's life: read, edited, pressed with the five-minute confirm for a sensitive class, cancelled; `docs/guides/praxis-ai.md` §6.11), `.reads` (a read of an answer run again, 25 a page, §6.12; the replay the export walks), `.export` (History's Export, Download Excel on an answer's read through the one export path with About This File, §6.16, and Download PDF on an answer's Overview, drawn again in the worker with the asker's rights on `templates/documents/ai-overview.html`, §6.19 item 8); the service pushes `ai:progress` to the asker's realtime room before each read (§6.1.8). The adapter in `services/ai/assistant/{orchestrator, answer}.js` over the engine `services/ai/engine/`, the prompt `services/ai/prompts/data-answers.md`; the Knowledge Hub is searched through its own read; the screens' views are the Assistant group of `packages/ui`, with `app/src/features/assistant/Card.tsx` wiring an answer's card (Edit, the press through Confirm It's You, Cancel, Draw It Again; `docs/guides/praxis-ai.md` §6.11); tested on the real migrations by `tests/integration/{ai-cards, ai-matrix, ai-summaries, ai-summaries-budgets, ai-summaries-finance, ai-summaries-recruitment, ai-summaries-partnerships, ai-summaries-people, ai-summaries-close, ai-overview-tables, ai-overview-export, ai-actions-workspace, ai-actions-leave, ai-actions-approvals, ai-actions-community, ai-actions-mailbox, ai-actions-people, ai-actions-queries, ai-actions-policies, ai-actions-performance, ai-attacks}.test.js` (the matrix with each scoped module's probes, the attack suite with the model scripted; `docs/guides/praxis-ai.md` §6.17), the action suites sharing `tests/integration/helpers/ai-actions.js` (people, scripted Gemini, the three ways to confirm); `tests/unit/foundation/ai-attacks.test.js` checks the attack suite's grading without a key; `tests/unit/foundation/ai-overview-stacked.test.js` the stacked parts, Budgets' summary, a read's `summary`, gate 23 rule 9 and the chart grading without a database, `ai-overview-tables.test.js` an Overview drawn from a whole list's own rows (§6.19 items 1 to 6), and `ai-overview-pdf.test.js` a chart in a document, the renderer's chart block, a summary's chart in naira and an older answer's spec rebuilt (items 7 and 8) |
| `library` | The Document Centre (`docs/guides/document-centre.md`): `/api/v1/library`, the list, its four figures, one document and the filters' options over the vault's `document` table, read through `shared/documents/library` so a row is listed only for a reader `vault.canRead` lets open it; `.search` (⌘K's Documents and Document Categories groups, the same rule). PR 2: the company's own documents (`.service` writes: Upload Document from a staged file, Edit Details, Upload New Version, Archive, Restore; categories with an audience; tags), `.access` (a company document's read rule, for the vault and as SQL), `.library` (its source), `.events` (events, the `company_document` and `letterhead_export` types, the Document Expiring notice and reminder, the text and letterhead handlers), `.text` (a library file's text into `document_text`; `jobs/handlers/document-text`, `jobs/schedulers/document-text-sweep`), `.letterhead` (Download Letterhead's Word file), `.ai` (`documents.find`, `documents.summary`, three cards); migrations `10510_company_documents.sql`, `10520_document_text.sql`, seed `10591_seed_document_centre_manage.sql`, template `templates/documents/blank-letterhead.html`, staging seed `seeds/staging/95_documents.js`; tested by `tests/integration/document-centre.test.js`. Thirteen modules give it their documents in a `<module>.library.js` each: `partners`, `agreements`, `proposals`, `offers`, `employment_contracts`, `queries`, `documents`, `organisation`, `expenses`, `disbursements`, `statutory`, `training`, `knowledge`. The screens are `app/src/features/documents/Library.tsx` (with `CompanyForms.tsx`, Upload Document, Edit Details and Upload New Version) and `Categories.tsx`; the rule is proved for every role by `tests/integration/library-access.test.js` |
| `ai_governance` | AI Control (brought forward): `/api/v1/ai-control`, each job's and action's chain, Make First, model prices and Find Prices, the monthly caps per provider and on all AI, Switch Off AI and Switch On AI (`migrations/10230_ai_switch.sql`; `/auth/me`'s `ai_available` from `services/ai/governance.js` `available`, read by the hub's `app/src/auth/ai.ts` `useAiAvailable`, which hides every AI button while AI is off; `docs/guides/ai-control.md` §6.7) |

The assistant answers from the manifests every module has carried since M1, and acts only through
a declared action a person confirms (A23 as amended 01/11/2026; `docs/guides/praxis-ai.md` §1.2,
§6.11): the module's own service function runs it, with the person's rights re-checked at the press.

### 5.14 M11 · Handover & Training · TB, all · 14 to 18 Dec

No new modules. The User Guide (`docs/manual/`, the Knowledge Hub's User Guide tab) is written
milestone by milestone from M0 as each is approved (JBS Praxis, 25/10/2026,
`docs/guides/user-guide.md` §1.1); the public site's chapter (`docs/manual/public-site.md`) was begun
with M4's pages (careers, a vacancy, applying, an assessment), M5 added signing and verifying and M7 a partner's proposal and agreement. M11
completes the guide with the training sessions, and brings `docs/runbooks/*.md` up to date. The nightly backup, the weekly restore drill and the uptime probe
were built in M0 and run from then on; M11 shows them working for the handover: a restore drill
timed in front of MyCity (`scripts/db/restore-drill.js`, its history in
`/srv/mycity/backups/drills.jsonl`) and an alert from the probe.

### 5.15 Background jobs by milestone

| Milestone | Handlers (`jobs/handlers/`) | Schedulers (`jobs/schedulers/`) |
|---|---|---|
| M0 | `email-send`, `pdf-render`, `notification-deliver`, `notification-push`, `media-derive`, `media-scan`, `av-transcode`, `import-validate`, `import-commit`, `reminders` (one person's daily digest; brought forward from M6) | `outbox-dispatch` (with the loop `loops/outbox-wake`: a commit runs it at once), `workflow-timeout`, `alert-ageing`, `media-reconcile`, `import-cleanup`, `urgent-repeats` (open urgent notices alerted again every 30 minutes, 08:00 to 18:00 Lagos), `reminders` (the reminder engine's tick every 5 minutes, and each person's daily digest queued; brought forward from M6), `places-name` (the device locations saved while address search was down, named every 5 minutes, 25 a run; `docs/guides/addresses.md` §7), `user-guide-index` (the User Guide's meaning index brought up to its chapters and the Guide Search model, every 15 minutes and at worker boot; `docs/guides/user-guide.md` §6.8) |
| M1 | `celebrations`, `mail-sync`, `attendance-day-close`, `home-alert-sweeps` (the morning's alert sweep, re-run by hand for a day), `scheduled-report`, `announcement-publish` (delayed, scheduled announcements), `mail-send` (delayed, scheduled and retried mail), `link-preview` (a chat link's card, fetched after the message commits) | `celebrations`, `community-membership` (every active login in #general and #announcements, hourly), `announcement-release` (the safety net behind `announcement-publish`), `mail-sync` (every minute: due mail, then every mailbox at the staff mail server's interval), `attendance-day-close`, `attendance-clock-watch` (clock-in and clock-out reminders and the System Clock-Out, every 5 minutes), `home-alert-sweeps` (Home's alert rules read every morning at 06:00 Lagos), `scheduled-reports`, `export-cleanup` (export files removed a day after they were made, every hour); loop `loops/mail-idle` |
| M2 | `task-recurrence`, `review-cycle-open` | `task-recurrence`, `review-cycles` |
| M3 | `query-rule-evaluate` | `query-rule-sweep` (people with a task due yesterday still open or done late queued for `overdue_task`, 06:20 Lagos) |
| M4 | `assessment-expiry`, `interview-reminders`, `talent-pool-purge` | `assessment-expiry`, `interview-reminders`, `talent-pool-purge` (the Talent Pool moved from M5, TB 04/11/2026), `apply-cv-purge` (CVs on Apply links that ended without an application, nightly at 02:47 Lagos) |
| M5 | | `signature-reminders` (lapsed signature requests ended, a sent offer's among them, 06:17 Lagos), `onboarding-dispatch` (cases whose start date has come begin onboarding with their plan's steps; owners of overdue steps reminded once, 06:43 Lagos) |
| M6 | | |
| M7 | `partner-inactivity` (the morning's follow-ups, re-run by hand), `agreement-renewal`, `proposal-questions` (a brief's question cards, after New Proposal and Try Again), `proposal-draft` (the writing job: the draft, its figure check and its pages) | `partner-inactivity` (each newly quiet partner's and lead's follow-up: its deals Follow-Up Required and one task for its owner, 06:30 Lagos, after `home-alert-sweeps`; `docs/guides/partnerships.md` §6.12), `agreement-renewals`, `proposal-expiry` (sent proposals past `valid_until` expired and their links stopped, daily, until `agreement-renewals` takes it; `docs/guides/partnerships.md` §13.2) |
| M8 | `budget-threshold` (the morning's sweep, re-run by hand for a day), `approval-ageing` | `budget-threshold` (each budget line 90% used, committed and spent, told to its department's head and Operations & People once, 07:00 Lagos; `docs/guides/expenses.md` §6.6), `approval-ageing` |
| M9 | | `system-health` (faults grouped, a readiness snapshot taken and anything open a day escalated, every 5 minutes), `system-health-digest` (the summary at 08:00 Lagos), `system-health-purge` (fault occurrences after 90 days; snapshots, traffic, samples and process beats after 30, nightly), `system-health-sample` (the whole server and whether the API answers, every minute), `integrations-watch` (the connections whose test is free tested, and each daily limit checked, every 15 minutes), `integrations-purge` (connection checks after 90 days, their use after 30, nightly), `exchange-rates` (today's exchange rates after midnight Lagos, and again within the hour if that failed) |
| M10 | `ai-find-prices` (a Find Prices run, its requests of 20 models one after another; brought forward with AI Control); `document-text` (a Document Centre library file's text read into `document_text`, PDF and Word, one at a time) | `training-joiners` (open training assignments enrol those who joined or moved into a department or role they name, then every assigned place still without its task gets it, 06:00 Lagos; the backstop to `training.enrol_joiners`, `docs/guides/knowledge.md` §6.7); `document-text-sweep` (library documents with no text, or a read failed a day ago, queued for `document-text`, 02:20 Lagos, `docs/guides/document-centre.md` §6.7) |

Home's `home-alert-sweeps` raises the Partner Inactivity alert (`src/modules/alerts/alerts.metrics.js`,
through Home's source adapters); M7's `partner-inactivity` is the follow-up after it, never a second
alert. `approval-ageing` (M8) is superseded by Home's sweep, which reads the workflow tables in the
metric's own SQL. Home's Budget
Threshold rules read whole budgets the same way; M8's `budget-threshold` warns about each category
line of a budget, once, as the handoff for M8 asked (`docs/handoff/m8-expenses.md` PR 5).
Their stub files stay for their milestones to delete or fill.

Every scheduler file must be named in `SCHEDULERS` or the worker never starts it;
`scripts/check/schedulers.js` fails the build otherwise, and every tick is recorded in
`schedule_run` so a job that stops is visible on Settings · Status.

Every scheduler takes `cron-lock` so a restart overlap cannot double-fire. Every handler is
idempotent: the outbox and BullMQ both deliver at least once.

---

## 6 · How data moves

### 6.1 One write path

Every write goes through the module's **service**. A form, a workflow decision, a screen the
assistant routes to, and a spreadsheet import all call the same function, so numbering, audit,
events and field rules apply the same way whatever the entry point. A repo never writes on behalf of
another module; call that module's service.

### 6.2 The contract (snake_case on the wire)

- Every body, query, path parameter and response is a Zod schema in
  `packages/contract/schemas/<module>.js`.
- Routes declare it: `route(router, "post", "/", { body, response }, handler)`.
- `npm run gen:contract` writes `packages/contract/contract.gen.ts`. **Never edit that file.** CI
  regenerates it and fails on any difference.
- Field names are `snake_case` and match the table columns. A key that is not a column is declared
  `virtual` with a reason.
- The frontend imports only from `@mycity/contract`; it may not declare its own Zod schemas.

### 6.3 Migrations

- Schema changes are `migrations/NNNN_name.sql`. Deterministic product/reference data is
  `seeds/reference/NNNN_seed_name.sql`. Both have `-- UP` and `-- DOWN` and are idempotent.
- The two folders share the milestone number blocks below. A number is unique across both folders;
  `db:migrate` interleaves them numerically and records every step in `schema_migration`.

| Milestone | Block | Milestone | Block |
|---|---|---|---|
| M0 | 0001 to 0999 | M6 | 6000 to 6999 |
| M1 | 1000 to 1999 | M7 | 7000 to 7999 |
| M2 | 2000 to 2999 | M8 | 8000 to 8999 |
| M3 | 3000 to 3999 | M9 | 9000 to 9999 |
| M4 | 4000 to 4999 | M10 | 10000 to 10999 |
| M5 | 5000 to 5999 | M11 | 11000 to 11999 |

- `seeds/build/` and `seeds/staging/` remain JavaScript service-level demo-data seeds; production
  never runs those folders. Reference SQL runs in every environment, so it holds only what the code
  cannot run without (A26): roles and permissions, numbering schemes, validated workflow
  definitions, code lists. No people, no transactions, no business choices.
- `seeds/staff/` is neither of those: it is MyCity's real staff list, and the deploy loads it on
  staging **and production** through the staff importer, as the system
  (`scripts/db/load-staff.js`, run by `scripts/deploy/deploy-gate` after the migrations). It is
  idempotent, sends no email, and never writes over an edit made in the app
  (`docs/guides/foundation.md` §6.1).
- The full rules, and the checks to run before a migration PR: `docs/MIGRATIONS.md`.
- Every table has `created_at` and `updated_at timestamptz` unless its documented infrastructure
  contract requires an exact shape.

- A merged migration is never edited. A change is a new file.
- Destructive steps (drop, rename, type change) are declared in the file header and ship one release
  after the code that stops using the column.
- Money columns are `numeric(18,2)`. IDs are `uuid` with `gen_random_uuid()`.
- Each milestone's migration adds the numbering schemes and workflow definitions it introduces.

### 6.4 Events and the outbox

`emit(client, event)` inside the service's transaction writes `event_log`, `audit_ledger` and
`event_outbox` together. Anything that must happen after (notifications, rule evaluation, PDF
rendering, search reindex, realtime push) is an outbox handler registered in `<module>.events.js` and
run by the worker after commit. Never send mail, render a PDF or call AI inside a request transaction.

### 6.5 Workflow

Approvals are definitions over `shared/workflow/engine.js` (Pixie's engine, ported). Adding a step is
data, not code. Services call `openInstance()` inside their transaction and react to
`workflow.completed` in an outbox handler.

---

## 7 · Rules that are not optional

1. **Money** through `shared/money` (`decimal.js`), `numeric(18,2)`, strings on the wire. Never
   `Number()`, `parseFloat` or `+` on money.
2. **Dates** ISO `YYYY-MM-DD` on the wire and in the database; day-first (`09/10/2026`) wherever a
   person reads one, PDFs and exports included. Business days come from `shared/time/working-week`.
3. **Numbers** for documents come from `numbering.allocate(client, type)` inside the transaction.
   Never `MAX()+1`, never a Postgres sequence, never reused.
4. **Files** go through `middleware/upload` and `shared/documents/vault`. A module stores a
   `document_id`, never a path. Hash the master the pipeline returns, never the bytes received.
5. **AI** through `services/ai/llm.service` only. No vendor SDK imports anywhere else. Output is
   provisional until a person accepts it.
6. **AI manifests** (`<module>.ai.js`): reads with a permission and a citation, and routes to a
   screen. Never a write (A23).
7. **Search providers** (`<module>.search.js`) for every module with records.
8. **Permissions**: every staff route runs `auth` then `requirePermission(key, action)`. Actions are
   `view create edit delete approve export`; it is `edit`, never `update`. Repos honour `req.scope`.
9. **Public routes** (`*.public.routes.js`) never import `auth` or `rbac`; they read through an
   allow-listed shape and are reached by token, or by slug for careers and vacancies only.
10. **Errors** are `AppError(code, message, status, fields)`. No SQL or stack trace reaches a client.
11. **Copy a person reads** (screens, mail, PDFs, exports, API errors): no em dashes, Title Case for
    chrome. On a screen, three tiers: operational content open, support text behind a help term
    or a Details row, system explanations never; hard word limits (`scripts/check/lib/copy.js`,
    FRONTEND_GUIDE §5).
12. **Production data**: never seeded, with one exception. Real records reach production by people
    using the product or through the import engine. The exception is **MyCity's own staff**
    (`seeds/staff/`), which every deploy loads on staging and production through the staff importer,
    as the system: a staff list is not demonstration data (TB, 16/10/2026;
    `docs/guides/foundation.md` §6.1). `seeds/build/` and `seeds/staging/` never reach production,
    and `scripts/db/seed.js` refuses it three times over.
13. **Pagination**: every list pages at 25 on the server through `shared/http/paged.js`
    (`pageQuery`, `sendPaged`). No `LIMIT`/`OFFSET` in a repo, no page-size key in the contract or
    the frontend, AI reads included. The one exception is `completeQuery()` with a
    `// pagination:complete <reason>` marker (BACKEND_STRUCTURE §16).
14. **No login without an employee.** The first administrator comes from `scripts/db/create-admin.js`
    (full employee, login and role in one transaction); everyone else is created in the app
    (BACKEND_STRUCTURE §17).
15. **One form system.** Every field in both apps comes from `packages/ui/src/form/` and validates
    as it is filled from the contract schema (`useContractForm`); nobody writes a raw `<input>`,
    `<label>` or `react-hook-form` call in a feature (FRONTEND_GUIDE §8, gate 12).
16. **Every shared component lives in `packages/ui`.** Neither app has a `components/` folder:
    PR 3 moved the last of them and the gate refuses one being created again. What a feature keeps
    beside its screens is wiring, not components (an endpoint bound to a shared component, the
    API's shapes mapped to the components', the app's session on the upload engine)
    (FRONTEND_FOUNDATION F8, F11, §7).
17. **Styling is the token scale, with no exemptions.** Named type, spacing, radius and leading
    steps; no arbitrary value, no raw hex, and no `style` prop in an app at all. A runtime value
    belongs in a shared component, where a class reads it from a CSS variable
    (FRONTEND_FOUNDATION F4, gate 13).
18. **Nothing the browser styles itself, anywhere.** No native `<select>` or phone picker, no
    browser date, number, checkbox or radio input, no `title` tooltip, no validation bubble, no
    toast or toast library styled outside the branded `Toaster`. Every control, list, tooltip and
    message is a `packages/ui` component in the brand's tokens, on both shells; `base.css` resets
    what the browser would still draw (autofill tint, spinners, clear buttons, tap flash, selection)
    (FRONTEND_FOUNDATION F25, FRONTEND_GUIDE §8.8, gate 21, no exemptions).
19. **One press, one request.** A button's handler hands back its work (`onClick={save}`), so the
    button is busy from the press until the work settles and refuses a second press, and the
    buttons beside it wait; never `() => void save()`, never `disabled={busy}`
    (FRONTEND_FOUNDATION F26, FRONTEND_GUIDE §8.4, lint `mycity/no-void-press`).
20. **Addresses are picked, never typed.** Every address or location a person enters, in both apps
    and on every environment, is an `AddressField` (a `PlacesField` for cities) bound to the
    contract's `PlaceInput`, saved through `shared/places` by the owning service. The API accepts
    only a place our address search or a pin signed, or the device's location while search is down;
    the Details line (flat, gate) is the only free text, printed before the address
    (FRONTEND_FOUNDATION F27, `docs/guides/addresses.md`, gate 22).
21. **A record opens in a sheet, never below its list.** On a phone a tapped row opens its record
    in a bottom sheet and nothing opens until a row is tapped; on desktop the list and the record
    sit side by side. A list and the record it opens are `ListDetail` (or `DetailPane`) from
    `@mycity/ui`, and gate 11 taps each phone screen's rows (FRONTEND_FOUNDATION F31, no exemptions).

---

## 8 · CI gates

`npm run ci` runs every gate and reports all failures, not the first. Its four groups (backend,
frontend, screens, checks) run at the same time, as CI's four jobs do, so a full run takes about as
long as the backend's tests; `npm run ci -- --serial` runs one gate after another. The screens
group builds its own demo app and gallery under `node_modules/.cache/mycity/`, away from
`npm run fe:build`'s `app/dist` and `packages/ui/dist-gallery`.

| Gate | From | Script |
|---|---|---|
| 1 Lint | M0 | `eslint` |
| 2 Tests, whole suite | M0 | `jest` |
| 3 Migration numbering | M0 | `check/migration-numbers.js` |
| 4 Migration reversibility | M0 | `check/migration-reversibility.js` |
| 5 Migration idempotency | M0 | `check/migration-idempotency.js` |
| 6 Schema drift | M0 | `check/schema-drift.js`, `check/contract-columns.js` |
| 7 Write routes validated | M0 | `check/route-contracts.js` |
| 8 Five-second rule | M0 | `check/five-second.js` (every screen, phone and desktop, in Chromium); backend copy in `check/dashes.js` |
| 9 AI manifest coverage | M1 | `check/ai-manifest-coverage.js` |
| 10 Search coverage | M1 | `check/search-coverage.js` |
| 11 Two shells | M1 | `check/two-shells.js` (every screen, phone and desktop, in Chromium; on a phone it taps each screen's first two rows and fails a record that opens in the page, F31) |
| 12 Inline validation, one form system | M1 | `check/forms.js` |
| 13 Palette | M1 | `check/palette.js` (hex only in `tokens.css`; F4 styling exemptions in `check/lib/styling-exemptions.json`, shared with both apps' lint) and the `no-hex` lint rule |
| 14 Contrast | M1 | `check/contrast.js` (runs `packages/ui/src/styles/tokens.test.ts`: every text pair, both themes) |
| 15 Day-first dates | M1 | lint rules in `packages/ui/eslint.shared.js`; `check/date-format.js` still empty (NOT BUILT) |
| 16 No native dialogs | M1 | `check/native-dialogs.js` (and its aliases) and the lint rule in `packages/ui/eslint.shared.js` |
| 17 No dashes | M1 | `check/dashes.js` (demo, both apps, `src/` strings, templates, the manual) |
| 18 Upload engine | M1 | `check/upload.js` (no raw file input outside `packages/ui/src/form`) and the lint rule |
| 19 AI manifests: reads, summaries, declared actions and routes only | M4 | `check/ai-no-writes.js`: no write by another name, no SQL and no `.query()` inside a manifest, every manifest loads (`docs/guides/praxis-ai.md` §6.11) |
| 20 Money | M6 | `check/money.js` |
| 21 Nothing the browser styles itself | M0 | `check/native-ui.js`: no native select, picker, spinner, checkbox, `title` tooltip, validation bubble or unbranded toast, in source and on every gallery page and app screen in Chromium (F25), no exemptions |
| 22 Addresses picked, never typed | M0 | `check/addresses.js`: every request body field named like an address is the contract's `PlaceInput` and kept by a registered owner, every owner registers its rename, and every address field on a screen is an `AddressField` or a `PlacesField` (F27, `docs/guides/addresses.md` §6.10); a deliberate exception carries `address:none <reason>` |
| 23 AI awareness | M10 | `check/ai-awareness.js`: the committed catalogue snapshot equals the manifests (`npm run gen:ai-catalogue`), an action's input is the schema its module's form validates with, every action has an integration test and an evaluation case, every module whose contract exports a `<Thing>Create` schema offers it, lists it in `not_offered` with a reason or opted out whole with one (`--list` prints the sweep), Try Asking names reads that exist and its charts summaries that exist, and every create and edit form of a built module is an action, reached `via` another, never for a named reason (`secret`, `device`, `personal`, `file`, `ai`) or on `scripts/check/ai-forms-gaps.json`, today's gaps, a list that only shrinks (decision 33; `docs/guides/praxis-ai.md` §6.15), and every read names the summary that answers its counts and totals or why it needs none (rule 9, §6.19 item 3; the list of reads waiting for one went with Appendix B PR 8) |
| 24 AI engine boundary | M10 | `check/ai-engine-boundary.js`: `services/ai/engine/` requires only Node's builtins and its siblings; nothing outside reaches past its index (`docs/guides/praxis-ai.md` §6.14) |

Pipeline guards from M0: `gen:contract --check`, `check/env-template.js`, `check/module-catalogue.js`,
`check/capabilities.js` (from M1: every capability catalogued once and seeded, §5.2), `check/public-surface.js`, `check/numbering-schemes.js`, `check/production-environment-refs.js`,
`check/ai-vendor-imports.js`, `check/ai-actions.js` (every AI call names an action registered in
`services/ai/actions.js`, with its job, its personal-data answer and who chose it; `docs/guides/ai-control.md`
§6.5), `check/shell.js`, `check/pagination.js`, `check/provenance.js`
(code and comments never name the project code came from; that lives in REUSE_MAP.md only).

Frontend guards, from M0 (FRONTEND_GUIDE §10): `gen:components --check` and `check/components.js`
(the catalogue is current; every shared component has its header, test and gallery page; nothing new
in an app's `components/`), and `fe:typecheck`, `fe:lint` (with `mycity/no-void-press`: a press
handler hands back its work, F26), `fe:test`, `fe:build` over `packages/ui`, `app` and
`public-app`; `check/mock-free.js` (no release build carries the mock, F12) and
`check/a11y.js` (axe on every gallery page at 390 and 1440 px, both densities, and on every app
screen, shell included, at both sizes).

Process gates, from M0. They check that the work is recorded where the team reads it:

| Gate | Script | Fails when |
|---|---|---|
| Progress | `scripts/check/progress.js` | Product code changed and `docs/PROGRESS.md` gained no dated note; or the file is malformed (86 rows, statuses, ticks, day-first dates, summary counts) |
| Guides | `scripts/check/guides.js` | Code a guide covers changed and the guide gained no Change log line; or a guide lost a template section or is missing from the index |
| README map | `scripts/check/readme-map.js` | A new file is neither where the map says files go nor named in this README |
| CODEOWNERS | `scripts/check/codeowners.js` | A placeholder or invalid username, a path with one owner, a renamed path, or a module or guide with no owner line |
| User Guide | `scripts/check/user-guide.js` | A chapter does not parse, links a screen or section that is not there, names a button the hub does not have, gives a step an action without its grant, or has a stale or missing picture; a milestone a chapter covers has a screen with no section; or code a chapter covers changed and the chapter and its pictures did not (`docs/guides/user-guide.md` §6.6) |

Progress, Guides and User Guide accept a reason instead, as a line in the PR description or a
commit message: `Progress-unchanged: <reason>`, `Guide-unchanged: <reason>` or
`User-guide-unchanged: <reason>`. A stale User Guide picture takes no reason: retake it
(`npm run guide:shots -- --stale`).

**Not built is not passed.** A gate whose script is still an empty file is reported as NOT BUILT
and listed at the end of `npm run ci`; it checks nothing yet. `npm run ci:list` shows each gate's
state. Once M0 is complete, CI runs with `CI_STRICT=1` and a NOT BUILT gate fails the build.

Gates 8 and 11 open every screen of `demo.html` (and the app, once it builds) in Chromium. CI
installs it; locally run `npx playwright install chromium` once after `npm ci`. They take a
`--screen=<Module>` filter (`node scripts/check/five-second.js --screen=Home`) while you work.

**Run `npm run ci` before every push.** A single test file passing is not evidence about the suite.

---

## 9 · Branches, review and release

1. Branch from `main`: `m<N>/<short-name>` (for example `m3/query-rules`).
2. PR title in Conventional Commits form: `feat(queries): raise a query on the third late arrival`.
3. One approving review, not the author, and from a code owner of every path the PR touches
   (`.github/CODEOWNERS`). GE and TB are owners of every path, so either one's approval is enough;
   a path's own owner (LA for data, AJ for the apps) is listed first. The `ci` check green. `main` is protected with no bypass, the
   repository owner included (`docs/runbooks/github-settings.md`). Collaborators push branches and
   open PRs; nobody pushes to `main`.
4. Merge to `main` deploys to **staging** automatically, runs the staging verification, and seals the
   build.
5. **Production** waits for an approver (GE or TB) who did not trigger the release, after testing on
   `hub.staging.mycityapp.io`. Production then receives the exact files staging ran.
6. No production release between 21 December and 5 January.
7. Rollback goes through `rollback.yml`, with the same approval.

Full detail: `docs/SYSTEM_ARCHITECTURE.md` §9.

---

## 10 · Local setup

```
nvm use                      # Node 20 (.nvmrc)
npm ci                       # exact versions from package-lock.json
cp .env.example .env         # fill DB, Redis, JWT secrets
npm run db:migrate           # against your local database
npm run db:seed -- --build   # synthetic data; refuses on staging and production
                             # set SEED_PASSWORD in .env first: the mock's people sign in with it
npm run dev                  # API
npm run dev:worker           # worker
npm run gen:contract         # after any schema or route change
npm run gallery              # every shared component in every state (packages/ui)
npm run new:component -- --name X --group Display   # a new shared component, never in a feature
npm run new:screen -- --module people --tab "Work Patterns" --m M1 --owner LA   # a new staff-app screen, every piece at once
npm run fe:test              # also fe:typecheck, fe:lint, fe:build: packages/ui and both apps
npm run ci                   # before every push; refuses a Node other than .nvmrc's
```

The seed command checks `APP_ENV`, the database name and the `system_marker` row, and refuses unless
all three say this is not production.

First login on a fresh local or staging database:

```
node scripts/db/create-admin.js --sample   # sample employee profile; asks email, role, password
```

On production, run it without `--sample` and enter the real person's details
(BACKEND_STRUCTURE §17).

---

## 11 · Adding something not on this map

1. If it is a feature of an existing module, it is a `<module>.<topic>.js` file in that module.
2. If two modules need it, it goes in `src/shared/` or `src/services/`, in the folder whose name says
   what it is; add it to §4 of this README in the same PR.
3. A new module needs: its folder in the §5.1 shape, its schema file in `packages/contract`, its
   permission key mapped in `access.catalog.js` and §5.2 above, its migration in its milestone's
   block, and its `.ai.js` and `.search.js` (or `// ai:none` and `// search:none` with a reason in its controller).
4. Never a second copy of a shared concern (a module-local mailer, money helper, date formatter,
   file store or AI client). CI checks several of these; review checks the rest.
5. **A finished module keeps no empty files.** The map creates every file empty before its module is
   built. When the module's milestone work is done, delete each of its files that is still empty and
   take it off this map in the same PR (and out of the feature guide's file list). A file kept empty
   for a later milestone stays, and its row says which milestone fills it, as `binding/` (M7) does.

---

## 12 · Team

| Initials | Name | Owns |
|---|---|---|
| GE | Godwin-Okoh Elisha | Architecture, schema, M0, M3, M4; community and mailbox in M1 |
| TB | Tom-Blake Asaah | Dashboard (M1), M6, M9, M10, M11 |
| LA | Love Adeola | Migrations and data (M0), attendance (M1), M7 |
| AJ | Adole Jerome | Frontend foundation, ESS (M1), M2, M5, M8 |

Engineered by [JBS Praxis](https://jbspraxis.com).
