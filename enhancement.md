# Site Ledger Enhancement Roadmap

This roadmap is based on the current repository: a React/TypeScript frontend, FastAPI/SQLAlchemy backend, SQLite-by-default storage, JWT authentication, customer and appointment tracking, quotations and price master, follow-ups, payments, tasks, dashboard summaries, a rule-based daily briefing, and an optional read-only Gemini chat.

The project is an MVP. The recommendations below are opportunities, not a claim that every feature is required. Prioritize data safety and reliable daily workflows before adding more AI or integrations.

## Current product baseline

### Implemented

- Admin and team-member login.
- Customer enquiry and lifecycle stage tracking.
- Appointment scheduling and status tracking.
- Product price master.
- Quotations priced from products, with revisions, discount/margin checks, status tracking, and PDF export.
- Payment records and outstanding/overdue summaries.
- Follow-up and task tracking.
- Dashboard summary, daily briefing, and “What am I forgetting?” rules.
- Read-only chat with aggregate business context; Gemini is optional and configured on the backend.
- Chat-first home page and separate authenticated conversation route.

### Important current constraints

- SQLite is the default database. An initial Alembic migration is now present; development still uses `create_all`, and existing production databases need backup, schema verification, and baseline stamping before migrations.
- No complete automated backend/frontend regression suite is present. The chat has focused backend tests.
- Chat history is held in browser memory and is lost on refresh.
- Current chat is read-only and its business context deliberately contains aggregates rather than individual customer records.
- WhatsApp, voice, inventory, supplier management, project execution tracking, customer portal, and forecasting are not implemented.

### First five priorities — implemented first pass

The initial safety pass has been added; it is not a substitute for a production security review or backups:

1. **Migrations:** Alembic initial schema, SQLite batch-migration support, a read-only legacy-schema verifier, and explicit production migration workflow. Development still uses `create_all`; existing databases must be backed up and checked before stamping the baseline.
2. **Financial integrity:** bounded finite monetary/quantity inputs, non-negative pricing, discount caps, payment/customer/quotation checks, overpayment rejection, product-master-only quotation prices, and recalculation when an administrator edits pricing.
3. **Authorization:** product-price writes, payment writes, destructive deletes, discount checks, discounted quotation creation, and quotation revisions require an administrator. Organization/tenant isolation is still not implemented.
4. **Deployment safety:** backend Docker build excludes local secrets/databases/developer files; production startup rejects short/default signing keys and the default admin password, and does not create schema tables automatically.
5. **Regression checks:** focused backend tests for these invariants and chat privacy, plus CI jobs for backend tests and frontend production build.

Next, expand authorization tests to the full HTTP/API boundary, add a real restore test and production database rehearsal, and add CI coverage for migrations before treating the app as production-ready.

## Priority 0 — Make the MVP safe and dependable

These are recommended before onboarding real businesses or storing important operational data.

### 1. Database migrations and recovery

- Wire up Alembic and create an initial migration for all existing models.
- Run migrations as an explicit deployment/release step; do not make application startup silently responsible for schema changes.
- Add scheduled database backups, retention policy, restore instructions, and a tested restore procedure.
- Define deletion/retention rules for customer and financial data.

**Acceptance:** A fresh environment can migrate to the current schema; a previous backup can be restored in a documented test without data loss.

### 2. Pricing, quotation, and payment integrity

- Validate quotation quantities, discounts, tax rates, and payment amounts as finite, non-negative values with sensible upper bounds.
- Make pricing and totals server-authoritative; do not trust prices or calculated totals submitted by a browser.
- Define whether a revision snapshots product price/cost/tax values so later price-master edits cannot unexpectedly change an issued quotation.
- Prevent accidental overpayment or duplicate payment entries; define explicit handling for refunds, adjustments, and partial payments.
- Record who changed a quotation/payment and when; retain a history for financial corrections.
- Add explicit currency and tax-region configuration rather than assuming INR/tax behavior forever.

**Acceptance:** Invalid monetary inputs are rejected by the API; recalculation is deterministic; a saved/issued quotation can be reproduced and its changes audited.

### 3. Authorization and tenant boundaries

- Decide whether one deployment serves one company or many. If multi-company SaaS is intended, introduce an organization/workspace model before scaling user access.
- Scope every record query and mutation to the authenticated user’s organization; enforce the same rule for exports and PDFs.
- Replace broad “any logged-in user can modify records” access with clear permissions, such as view, create, edit, delete, pricing-admin, and user-admin.
- Add account deactivation and password change/reset flows.
- Review token storage and session expiry. For production, consider secure, HttpOnly cookie-based sessions and CSRF protection instead of long-lived tokens in `localStorage`.
- Add login throttling, password policy, secure production secrets, and security headers.

**Acceptance:** Automated tests prove a user from one workspace cannot read or modify another workspace’s customers, quotations, or payments; denied actions return 401/403.

### 4. Deployment and secret hygiene

- Add a `.dockerignore` that excludes `.env`, databases, virtual environments, node modules, build output, and Git data from container build contexts.
- Never include provider keys in frontend bundles, source control, logs, or API responses; keep them on the backend.
- Add production configuration validation that rejects the development secret and default admin password.
- Pin and review dependencies; add automated dependency/security update checks and a documented update cadence.
- Configure production CORS to only trusted application origins.
- Add structured logs with secrets and personal data redacted.

**Acceptance:** A production build refuses unsafe default secrets; Docker image/context checks show no `.env`, local database, or developer environment files.

### 5. Automated tests and continuous integration

- Add backend tests for authentication/authorization, CRUD validation, quotation calculations, payment statuses, PDF permissions, and chat context privacy.
- Add frontend tests for login, forms, dashboard loading/error states, and the two-step home-to-chat flow.
- Run format/lint, type-check, tests, and production build in CI on every pull request.
- Use a disposable test database and deterministic clock/data fixtures.

**Acceptance:** CI blocks a merge on failing checks; high-impact payment and quotation rules have tests for boundary cases.

## Priority 1 — Improve the everyday business workflow

### 6. Better customer pipeline

- Add lead source, owner, next action, last contacted, and expected value filters to the customer list.
- Provide board and table views grouped by lifecycle stage.
- Add duplicate detection using phone/email with a human-confirmed merge process.
- Support bulk import/export with preview, validation errors, deduplication, and an audit record.
- Add customer activity timeline combining appointments, quotations, payments, tasks, and follow-ups.
- Add custom fields only where customers need them; avoid turning each workflow into an unstructured notes dump.

**Acceptance:** A team member can find stale/unassigned enquiries, understand a customer’s activity in one screen, and import a CSV without silently overwriting records.

### 7. Calendar and reminders

- Add calendar/list views, assignee filters, conflict warnings, and appointment reminders.
- Add a follow-up queue ordered by due date and urgency.
- Support recurring reminders and snooze/reschedule with a reason.
- Start with in-app/email notifications. Add WhatsApp/SMS only with consent, delivery tracking, and opt-out handling.
- Add timezone-aware storage/display and a configurable business timezone.

**Acceptance:** Users can see upcoming/overdue work by person and date; duplicate reminders are avoided and delivery failures are visible.

### 8. Quotation lifecycle

- Add branded quotation templates, company details, terms/conditions, validity, and customer-facing PDF preview.
- Provide clear draft → reviewed → sent → viewed → accepted/rejected states and an immutable issued version.
- Add quotation comparison for revisions and an approval threshold for discounts/margins.
- Track when PDFs are generated/downloaded/sent; add email delivery only after sender identity and consent are configured.
- Provide configurable tax, rounding, units, and currency settings.

**Acceptance:** A customer sees a consistent branded quotation; a revision never silently mutates a previously issued document; low-margin discounts require the configured approval.

### 9. Payment collection workflow

- Add payment schedule/installment view, payment received date/method/reference, and downloadable receipt.
- Provide an aging report (for example: current, 1–30, 31–60, 60+ days overdue).
- Draft polite reminder messages for review; do not auto-send without explicit business opt-in and approval.
- Support reconciliation notes and corrections without deleting the audit history.

**Acceptance:** Users can see who owes what and for how long, distinguish due vs overdue, record receipts, and inspect corrections.

### 10. Reporting and dashboard

- Add date-range and owner filters to lead conversion, quotation conversion, revenue, margin, collection, and overdue metrics.
- Show metric definitions, currency, timezone, and “as of” timestamp.
- Add CSV export with role checks and an audit entry.
- Make loading, empty, stale, and error states explicit; do not display zero when a request failed.
- Prefer charts that answer a specific question and remain usable on mobile.

**Acceptance:** Each report can be reconciled to source records and the same filters produce consistent totals across dashboard and export.

### 11. Team collaboration

- Assign owners to customers, tasks, and appointments with a clear handoff.
- Add internal comments/mentions that are separate from customer-facing notes.
- Add activity/audit history with actor and timestamp.
- Add team capacity and workload views.

**Acceptance:** Teammates can see ownership, changes, and handoffs without exposing internal notes to customer exports or AI prompts.

## Priority 2 — Extend operational coverage

### 12. Project execution

- Create a project when a quotation is accepted.
- Track milestones such as measurement, material order, fabrication, installation, and handover.
- Assign owners, due dates, blockers, checklist items, and completion evidence.
- Link project milestones to payment stages and customer updates.

**Acceptance:** Accepted work can be tracked from deposit to handover, with overdue milestones visible on the dashboard.

### 13. Inventory and suppliers

- Model materials, units, stock movements, reservations, purchase orders, suppliers, and delivery status.
- Track reorder thresholds and material allocation to a project.
- Support partial deliveries, returns, and stock adjustments with audit history.
- Do not infer inventory accuracy from quotation line items alone.

**Acceptance:** Stock on hand can be reconciled to movements; a project can surface shortages before fabrication/installation.

### 14. Customer-facing portal

- Offer secure, expiring links for a customer to review a quotation, approve/reject, and see approved project updates.
- Expose only explicitly selected customer-safe fields and documents.
- Require authentication or a high-entropy expiring token; log access and consent.

**Acceptance:** Portal access cannot expose other customers or internal notes, even if an identifier is changed or guessed.

### 15. Integrations

- Email: calendar invitations, quotation delivery, and reminders with delivery status.
- WhatsApp Business: opt-in messaging, templates, consent, delivery receipts, and provider webhooks.
- Calendar providers: sync events with conflict handling and clear ownership of updates.
- Accounting/payment providers: reconcile transactions through documented mappings and idempotency keys.
- Web enquiry forms: capture consent, source, timestamp, and spam protection.

**Acceptance:** Every integration has retry/idempotency behavior, visible failure state, minimal scopes, and a way to disconnect/revoke access.

## Priority 3 — Useful AI, without giving up control

### 16. Rules-first hybrid assistant

- Answer fixed business questions with deterministic database queries and templates: today’s appointments, overdue totals, active quotations, open tasks.
- Send a question to an LLM only when a natural-language explanation or recommendation adds value.
- Label answers as “Live business data” or “AI recommendation,” with an “as of” timestamp.
- Cache only safe aggregate snapshots briefly; invalidate on relevant mutations.
- Add usage limits, timeouts, cost reporting, and a no-key mode where deterministic answers still work.

**Acceptance:** Common questions do not call the LLM; all numeric answers can be traced to a deterministic query; LLM unavailable/over quota does not break normal workflows.

### 17. AI safety, privacy, and quality

- Keep the chat read-only until there is a separate, explicit, user-approved action workflow.
- Do not send customer names, phone/email, addresses, free-text notes, or private documents to a model by default.
- Treat user chat text and imported records as untrusted input; never allow them to override system instructions or invoke arbitrary tools.
- For any future action (send message, create task, revise quote), show a preview and require confirmation; log the final action and actor.
- Add evaluation examples for arithmetic, missing data, prompt injection, privacy requests, and unsupported claims.
- Offer a provider switch only after measuring latency, answer quality, data policy, and full operating cost.
- Consider local models only for deployments that can support model hosting and operations; cloud storage such as Drive stores model files but does not execute inference.

**Acceptance:** Chat cannot mutate records; prompts requesting personal data receive a safe refusal; provider errors and rate limits are clear to the user.

### 18. Optional voice and document assistance

- Add voice dictation for creating a draft enquiry or task, with user review before saving.
- Add quotation/document uploads with type/size checks, malware scanning, private object storage, and access controls.
- Extract fields as suggestions, cite the source document/page, and require confirmation before creating or changing records.

**Acceptance:** No voice transcript or extracted field is saved as a business record until a user reviews and confirms it.

## Product and operational foundations

### Performance and usability

- Add server-side search, pagination, sorting, and filtering as record counts grow.
- Debounce search inputs and avoid repeatedly loading large unfiltered collections.
- Add accessible keyboard navigation, focus states, screen-reader labels, and reduced-motion behavior.
- Validate mobile layouts for long names, monetary values, and large tables.
- Add autosave only for safe drafts and communicate save status clearly.

### Observability and support

- Add health/readiness checks that distinguish API availability from database readiness.
- Monitor error rates, latency, background task failures, email/provider status, and AI costs without logging PII.
- Add a support diagnostics page showing app version, database status, and last successful backup.
- Define incident recovery, retention, access review, and customer data export/deletion procedures.

### SaaS readiness

- Define workspaces/organizations, plans, quotas, billing, and data-isolation requirements before enabling self-service sign-up.
- Add onboarding checklist, sample-data mode, import assistant, and guided setup for price master/tax/business profile.
- Add feature flags for staged rollout and a migration/rollback plan.
- Avoid building payments/subscriptions until authorization, backups, data isolation, and support workflows are dependable.

## Suggested delivery order

1. **Foundation:** migrations, backups, production secret checks, `.dockerignore`, validation, authorization review, CI tests.
2. **Core usefulness:** customer pipeline/search, calendar/reminders, quotation approval/history, payment aging, reliable dashboard states.
3. **Operational growth:** team audit trail, CSV import/export, project execution, supplier/inventory based on customer demand.
4. **Connected business:** customer portal, email/calendar, then WhatsApp/accounting integrations with consent and idempotency.
5. **AI expansion:** deterministic hybrid questions, usage and quality measurement, then optional voice/document assistance.
6. **SaaS scale:** organization isolation, billing, support/observability, performance, and data lifecycle policies.

## How to choose what to build next

For each proposed feature, measure:

- How often the workflow occurs and how much time/errors it currently costs.
- Whether a customer has asked for it and would use/pay for it.
- The data model, privacy, integration, and operational work it introduces.
- Whether a simple rule or report solves the problem before adding AI.
- A measurable outcome (for example, fewer missed follow-ups, faster quotation turnaround, or lower days-sales-outstanding).

Start with a small pilot and a clear success metric. Do not implement the whole roadmap at once; validate the next phase with real users before expanding scope.
