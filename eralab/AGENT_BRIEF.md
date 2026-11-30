# Development brief: ERA Lab Workspace

## Goal

Give ERA Lab one straightforward workspace for research programs, active manuscripts, writing plans and day-to-day coordination. A researcher should see what to do next and where supporting material is. The lab lead should see upcoming dates and work needing review across programs.

The requested base is Kaneo. This repo includes its source and an isolated `eralab/` layer. Reuse Kaneo's users, workspaces, permissions, tasks, projects, comments, custom fields, calendar and persistence. The Docker path uses the released upstream image; a source edit does not change that image until you build and select a new one.

## Read first

Paths below are relative to `eralab/`:

- `docs/CONTEXT.md`: six public programs and dated sources.
- `config/workspace.json`: nine initial projects, 24 undated/unassigned templates and workflows.
- `docs/WORKFLOWS.md`: research tasks versus manuscripts versus writing sessions.
- `docs/DEPLOYMENT.md`: first-run path and runtime boundaries.
- `docs/UPSTREAM.md`: separate source and runtime snapshots.
- `docs/VERIFICATION.md`: completed checks and live-instance checks still needed.

Seed tasks are proposals. Unknown owners, dates, budgets, venue deadlines and results stay unknown. The public bibliography is not the list of active manuscripts.

## Already implemented

`setup.mjs` creates local credentials. `bootstrap.mjs` validates offline by default and applies the manifest through Kaneo API only with `--apply`. It resumes marked setup and preserves completed projects. `plan-paper.mjs` generates a proposed backward schedule and optional ICS. `apply-plan.mjs` creates dated native tasks on explicit apply and preserves marked tasks. No background automation service is installed by these scripts.

## P1: daily research views

Use a native Kaneo plugin if the deployed release supports the required SDK. Inspect `packages/plugin-sdk`, `examples/plugins/task-progress` and `apps/docs/core/plugins`. Keep data and authorization in Kaneo; avoid a parallel task database.

| Capability | Outcome | Acceptance criterion |
| --- | --- | --- |
| Lab overview | Programs, overdue tasks and work awaiting review | Authorized live data, useful empty/loading states, no invented progress |
| Manuscripts view | Filter papers by program, stage and next milestone | Submitted, Revision, Accepted and Published stay distinct; one record per manuscript |
| Lab calendar | Dates across selected projects | Exact instants and original deadline timezone; undated work visible separately; workspace isolation |
| New-paper flow | Create manuscript, link program, generate editable plan | Review dates and destination before apply; no duplicates; rolling journal can have no venue deadline |
| Brand and language | Recognize ERA Lab and understand the interface | Small brand changes, Vietnamese/English, keyboard/mobile support, upstream notices retained |

Keep a small set of views: overview, projects, manuscripts, calendar and personal tasks. These custom views are next work, not part of the delivered interface.

## P2: review through publication

Add submission history linked to a manuscript: venue, verified source, original deadline timezone, actual submission time, receipt/reference, decision and revision dates. Retain rejected attempts. Keep acceptance and publication dates separate. Status changes must not manufacture a DOI or published record.

Link datasets, code, experiments and artifacts using existing task relations/descriptions/fields where sufficient. Introduce a structured entity only when a demonstrated workflow needs it. Export data in a documented portable format.

## P3: optional assistants

Prepare a weekly draft summary and suggest next steps from authorized tasks and evidence. Every suggestion links to source tasks and identifies unknowns. Add integrations for a concrete use. Sending messages, posting content and submitting papers remain separately authorized actions. A new AI service is not needed merely to run the board.

## Implementation constraints

- Read the actual release API/schema; stable column slugs differ from display names.
- Keep `done` as the final column's slug for 2.50.0 rollup compatibility. Published can be its display label.
- Store exact calendar instants plus original deadline wording. AoE is not Vietnam midnight.
- Scope all data to the authorized workspace; hidden UI controls are not permission checks.
- Keep secrets, private plans/drafts and calendar feed URLs outside public source.
- Bootstrap is initial setup, not a destructive configuration sync; preserve human edits.
- Run one bootstrap/importer per target at a time; local locks are not distributed transactions.
- Website product status and template tasks do not establish internal research progress.

## Demonstration before calling an implementation ready

Start a clean test instance; create first admin/workspace; bootstrap twice; verify nine projects without duplicates. Create a test manuscript, link its program, add a dated writing task, check Calendar, reload and verify persistence. Verify distinct review/acceptance/publication stages. Check another account's workspace access and the logged-out view. Test a real upload if enabled. Restore a test backup before using production data.

Run focused tests and relevant package typechecks for changed code. For a new UI, verify it in a browser. Report limitations plainly; passing mock tests does not prove a server deployment.
