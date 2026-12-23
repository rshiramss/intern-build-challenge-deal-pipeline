# AI Log

> Track 2: **Agent Deal Pipeline** (`manpow/intern-build-challenge`).  
> Built with multiple AI tools across research, spec design, implementation, and adversarial review. Remaining `TODO` items require the author's own words and transcript exports.

## Tools I used

- **Antigravity / Orca (Gemini Helium):** read the challenge repository and seed data (`properties.json`, `messy-properties.csv`), created `IDEAS.md` and a formatted 13-page PDF snapshot of the brief, researched New Western's operating model (acquisitions → dispo → Sherman Bridge / Spartan Title), drafted `docs/TRACK2_SPEC.md`, verified `pnpm typecheck` + `pnpm test` (78/78 passing), organized 9 clean atomic Git commits, added `SUBMISSION.md`, and published the GitHub repository.
- **Browser subagent (via Chrome DevTools MCP):** read public Reddit threads across `r/WholesaleRealestate`, `r/HouseFlipping`, `r/RealEstateTechnology`, `r/CRM`, and `r/CRMSoftware` to extract real-world pain points (deadlines anchored to effective date, 20–25% silent staleness, 5d/2d/overdue escalation, fixed enums to avoid tagging rot). *(X search and `old.reddit.com` hit login walls, and DuckDuckGo hit a CAPTCHA; stopped at all gates rather than bypassing them.)*
- **Claude Code (Claude Opus 5.6):** implemented the Next.js + Drizzle + Postgres application, pure domain rules, 30-deal relative-date seed, Vitest unit/integration suites, Playwright e2e suite, and initial drafts of `README.md`, `DECISION_LOG.md`, and this log.
- **Separate Claude Code review agent:** ran an adversarial review comparing the finished code against `docs/TRACK2_SPEC.md` and reporting real bugs with failing scenarios.

## Prompts that mattered

1. **Challenge breakdown & practitioner research (Orca/Gemini + `/browser`):**  
   Asked to break down `manpow/intern-build-challenge`, research New Western's actual business model (acquisitions vs. dispositions), and browse Reddit/X for what real estate investors, agents, and transaction coordinators complain about most.  
   *What I did with the output:* used those findings to shape `docs/TRACK2_SPEC.md` around real failure modes—specifically anchoring contract deadlines to `effective_date`, escalating at `5d / 2d / overdue`, enforcing a fixed `lost_reason` dropdown, and ranking Daniel's morning queue by urgency instead of opening on a Kanban board.
2. **Spec-driven build (Claude Code):**  
   `"Could you go ahead and build the track two spec.md"` — handed the written spec directly to Claude Code instead of prompting ad hoc feature by feature.  
   *What I did with the output:* kept architecture cleanly split into `src/domain/` (pure, I/O-free rules), `src/server/` (transactional service + zod actions), `src/db/` (Drizzle schema), and `src/components/`, matching every rule in the spec.
3. **Adversarial review prompt (Claude Code → separate review agent):**  
   Asked a fresh review agent to compare the implementation against `docs/TRACK2_SPEC.md` and report concrete bugs with failing scenarios—not style nits.  
   *What I did with the output:* caught and fixed **five real bugs** that the existing passing test suite had missed (detailed below).

## Where the AI was wrong (and how it was caught)

1. **Whole-number `baths` column (`src/db/schema.ts`):**  
   *What happened:* AI typed `baths` as an integer without inspecting `data/properties.json`, which contains `1.5` baths.  
   *How caught:* Running the seed script crashed immediately.  
   *Fix:* Changed column to `real("baths").notNull()` and regenerated the migration.
2. **Re-signed contracts kept stale milestone ticks (`src/server/deal-service.ts`):**  
   *What happened:* Moving a renegotiated deal back to `UNDER_CONTRACT` with a new `effective_date` kept the old `emdDone`, `inspectionDone`, and `titleClear` booleans checked—meaning new deadlines would never trigger overdue alerts. **All 74 tests passed with this bug present.**  
   *How caught:* Independent review agent traced the renegotiation → re-sign scenario.  
   *Fix:* Reset `emdDone`, `inspectionDone`, and `titleClear` to `false` whenever a contract is re-signed with a new `effective_date`, while preserving ticks on amendments that keep the same anchor date. Added both cases to `tests/integration/deal-service.test.ts` (*"re-signing a contract reopens its milestones"* and *"amending a contract without re-signing keeps finished milestones"*).
3. **Stale browser tabs could overwrite newer edits (`src/server/deal-service.ts`):**  
   *What happened:* Saving ARV/estimates from an outdated tab also submitted the old `offer_price`, silently clobbering a newer offer.  
   *How caught:* Review agent checked multi-tab race behavior.  
   *Fix:* Added optimistic concurrency via `expectedVersion` compared against `deal.updatedAt.toISOString()` before mutating, refusing stale writes with a clear error. Covered by unit/integration tests (`describe("stale forms")`) and a two-tab Playwright test.
4. **Effective date prefilled with today (`src/components/drawer/stage-control.tsx`):**  
   *What happened:* Defaulting `effectiveDate` to today meant an agent logging a contract signed 3 days ago could accidentally shift *every* derived deadline (`EMD`, `Inspection`, `Title Clear`) forward by 3 days—the exact failure mode flagged in `docs/TRACK2_SPEC.md`.  
   *How caught:* Review agent compared form defaults against the spec's anchor-date warning.  
   *Fix:* Left `effectiveDate` blank when unset (`defaultValue={deal.effectiveDate ?? undefined}`) and rejected future effective/closing dates server-side.
5. **Broken `"Try again"` button (`src/app/error.tsx`):**  
   *What happened:* AI used an error-boundary callback API that did not re-fetch server data.  
   *How caught:* Verified against installed Next.js 16 docs.  
   *Fix:* Switched to `retry()` (`ErrorPage({ retry })`) so transient database wake-ups actually reload.
6. **Submitting one form cleared unsaved state in sibling forms (Deal Drawer):**  
   *What happened:* Logging a call reset an unsaved next-step or numbers draft in the same drawer.  
   *How caught:* Manual flow testing / review of drawer form wiring.  
   *Fix:* Isolated drawer sub-forms (`log-form.tsx`, `next-step-form.tsx`, `stage-control.tsx`, `numbers-panel.tsx`). Covered by Playwright test (*"a stale tab can't undo a newer offer, and logging keeps unsaved numbers"*).

*(Minor tooling mistakes caught along the way during repo setup: unquoted `?recursive=1` URL broke a zsh `curl` call; headless Chrome PDF export initially spilled Track 3 and Appendix B onto orphan pages until visually inspected with page images and tightened from 17 → 13 pages.)*

## How the work was verified

- **Static checks:** `pnpm typecheck` (`next typegen && tsc --noEmit`) passed cleanly with zero errors.
- **Automated tests — `pnpm test` (78/78 passing across 7 files, run against embedded Postgres):**
  - `tests/unit/transitions.test.ts` — exhaustively checks all 49 stage-to-stage pairs against allowed transitions, required fields, and locked `CLOSED` state.
  - `tests/unit/health.test.ts` — tests exact staleness boundaries (day before vs. threshold day) for each stage, urgency sorting, missing next steps, and `5d / 2d / overdue` escalation.
  - `tests/unit/milestones.test.ts` — derived `EMD (+3d)`, `Inspection (+7d)`, `Title Clear (close - 5d)`, and manual overrides clearing on anchor change.
  - `tests/unit/dates.test.ts` — US Central business-date math independent of server timezone.
  - `tests/unit/pipeline.test.ts` — KPI totals (excluding `DEAD` from active value), stage summaries, and event-derived conversion funnel.
  - `tests/unit/seed.test.ts` — validates all 30 seeded properties and realistic overdue/stale/closed/dead distribution.
  - `tests/integration/deal-service.test.ts` (18 tests) — transactional `deal_events` writes, failed moves leaving zero partial writes, re-sign resets vs. amendments, future-date rejection, `expectedVersion` stale-form rejection, agent vs. manager scoping, staleness clock rules (calls reset it; rescheduling & Priya's notes do not), milestone updates, and `updateNumbers` guards.
- **End-to-end Playwright suite (`tests/e2e/pipeline.spec.ts`):** 6 flow tests across desktop & 390px mobile (and 320px–1440px horizontal-scroll checks), including refresh persistence, losing-a-deal validation, two-tab stale-offer protection, Priya's manager view & history, and blocking cross-agent URL access.
- **Repository hygiene:** confirmed `.env` and `.pglite/` are gitignored and untracked via `git ls-files` before pushing publicly.
- **Live deployment & manual verification:** Claude Code ran a signed-out browser check on the live URL: both pages load, a logged call survives a refresh, and the home page does not scroll sideways at 375px. TODO: check it yourself, including on a real phone.

## What I did without AI

- **Product & track selection:** Read the challenge brief, weighed the three tracks against the 100-point rubric and New Western's business model, and chose **Track 2 (Agent Deal Pipeline)** over Tracks 1 and 3.
- **Process & environment setup:** Directed the spec-first workflow end to end (research → spec → build → independent review → documentation → submission), enabled Chrome remote debugging to let the research pass inspect public Reddit threads, and managed GitHub/Vercel account access.
- **Editorial & submission judgment:** Asked for deeper, code-anchored bug detail in this log, verified whether New Western wanted raw transcripts alongside the 1-page summary, recorded my own voiceover for the walkthrough video (`walkthrough-1m37s-my-voice.mp4`), and deliberately removed the longer TTS walkthrough rather than submitting an AI-voiced demo.
- **What I would not trust AI to ship unsupervised on a team:** Schema type assumptions against real data (the integer `baths` crash), stateful reset logic across workflow transitions (stale milestone checkboxes after re-signing), multi-tab overwrite safety, default date values that silently anchor legal deadlines, and verifying live deploys or committing public repos without a secret scan.
- *(Add any additional manual checks you performed in the browser/phone before submitting.)*

## Full history

Exported transcripts are checked directly into this repository under [`ai-history/`](ai-history/README.md):

- **Research, spec & repo setup (Antigravity / Orca — Gemini Helium + browser subagent):** [`ai-history/orca-research-and-setup.md`](ai-history/orca-research-and-setup.md)
- **App build & tests (Claude Code — Opus 5.6):** [`ai-history/claude-code-build.md`](ai-history/claude-code-build.md)
- **Independent adversarial code review (Claude Code subagent):** [`ai-history/claude-code-review.md`](ai-history/claude-code-review.md)
