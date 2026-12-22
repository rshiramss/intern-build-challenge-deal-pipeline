# Track 2 Spec — Agent Deal Pipeline (New Western–Style Acquisitions)

**One-liner:** A fast deal-pipeline app that keeps **Daniel** (an investor-focused acquisitions agent juggling ~30 live deals) from letting follow-ups or deadlines slip, and lets **Priya** (his manager) see pipeline health, bottlenecks, and deal history without calling a status meeting.

**Challenge budget:** 4–6 focused hours inside a 24-hour window.  
**Core scoring priorities:** Concept grasp (25) · AI creativity & verification (25) · Independence & shipping (20) · Product judgment (15) · Code quality (15).

---

## 1. Real Estate Basics (Plain-English Cheat Sheet)

You don't need a real estate book—here is how a company like **New Western** actually runs a deal from first phone call to closing:

- **Acquisitions (the "buy" side — *Daniel*):** Finds distressed/off-market houses, talks to motivated sellers, estimates value and repairs, makes a discounted cash offer, negotiates, and signs a **Purchase Agreement** to lock the house under contract.
- **Dispositions / "Dispo" (the "sell" side):** Once the house is under contract, the team markets it to local cash buyers/investors and assigns or double-closes the contract at a markup (the **spread**).
- **Contract-to-Close (Escrow / Title):** After both parties sign (**Effective Date**), deadlines start ticking—delivering the **Earnest Money Deposit (EMD)**, completing property **inspection / due diligence**, clearing **title** (checking for liens/debts), and signing final closing docs.
- **Why deals die:**
  1. Seller goes cold because nobody followed up fast enough.
  2. Deadlines were anchored to the wrong date (e.g., guessing instead of counting from the *Effective Date*).
  3. Inspection reveals a major issue (foundation, roof, title lien) or buyer backs out.
  4. Unowned handoff between the agent, buyer, lender, or title company.

### Key Terms You'll Use in the UI
| Term | Meaning |
| --- | --- |
| **ARV** | *After Repair Value* — estimated resale value once renovated. (Estimate, not fact.) |
| **Repair Estimate** | Rough estimated cost of renovations. (Estimate, not fact.) |
| **MAO** | *Maximum Allowable Offer* — rough ceiling price an investor can pay (commonly `(ARV × 0.70) - Repairs - Fee`, though flexible by market/rehab scope). |
| **Effective Date** | The day the Purchase Agreement is fully signed by both sides. **All contract deadlines count forward from this date.** |
| **EMD** | *Earnest Money Deposit* — good-faith deposit sent to escrow/title (typically within 1–3 days of Effective Date). |
| **Option / Inspection Period** | Window (typically 5–10 days from Effective Date) to inspect the house and walk away or renegotiate. |
| **Spread / Deal Value** | Expected gross fee/profit (`expected_exit_price - offer_price`) or contract price (`offer_price` / `list_price` fallback before an offer is made). |

---

## 2. Pipeline Stages & Transition Rules

These **7 stages** (6 active + 1 terminal) map directly to the brief (*"lead comes in → evaluates → makes offer → negotiates → contract signed → closes, or falls apart"*) and match New Western's real acquisitions workflow:

| # | Stage (`enum`) | What it means | Default `max_days_stale` (no activity) | Required fields to enter |
| --- | --- | --- | --- | --- |
| 1 | `LEAD` | Homeowner lead came in; not yet evaluated | **2 days** | Property + seller name |
| 2 | `EVALUATING` | Estimating ARV, repairs, motivation, walkthrough | **3 days** | Initial contact note or seller motivation |
| 3 | `OFFER_SENT` | Cash offer submitted; waiting on seller response | **3 days** | `offer_price > 0` |
| 4 | `NEGOTIATING` | Seller countered or discussing price/terms | **2 days** | `offer_price > 0` + counter/note |
| 5 | `UNDER_CONTRACT` | Purchase agreement signed; EMD, inspection, title & dispo active | **4 days** *(also tracks contract deadlines)* | `offer_price > 0`, `effective_date`, `target_close_date` |
| 6 | `CLOSED` *(terminal)* | Funded, recorded, paid | — *(never stale)* | `closed_at` |
| 7 | `DEAD` *(terminal)* | Deal fell apart / lost / seller declined | — *(never stale)* | `lost_reason` (enum, required!) |

### Allowed Transitions *(unit-tested pure function)*
- **Forward:** Any step `+1` (e.g., `LEAD → EVALUATING → OFFER_SENT → NEGOTIATING → UNDER_CONTRACT → CLOSED`), **provided required fields are present**.
  - *Skip allowed for real life:* `EVALUATING → UNDER_CONTRACT` (seller accepts immediately) and `OFFER_SENT → UNDER_CONTRACT` (accepted without counter) are allowed **only if** `offer_price`, `effective_date`, and `target_close_date` are supplied.
  - *Block nonsensical jumps:* `LEAD → CLOSED` or `LEAD → UNDER_CONTRACT` directly is **blocked** with a plain-English error (*"Evaluate property and record an offer price before moving to Under Contract"*).
- **Backward (real-world reversals):**
  - `NEGOTIATING → EVALUATING` (need new walkthrough / repair re-estimate)
  - `OFFER_SENT → EVALUATING` (revise underwriting)
  - `UNDER_CONTRACT → NEGOTIATING` (inspection renegotiation / price reduction)
- **Exit to `DEAD`:** Allowed from **any active stage** (1–5), **must select a `lost_reason` dropdown** (no free-text tagging rot!):
  - `Price Too Far Apart` · `Seller Ghosted` · `Sold to Competitor` · `Inspection / Rehab Issue` · `Title / Lien Issue` · `Buyer Fallout` · `Seller Changed Mind`
- **Reopen from `DEAD`:** Allowed back to `EVALUATING` (requires a note explaining why it revived).
- **`CLOSED` is locked** (cannot be accidentally dragged backward).

> **Document in `DECISION_LOG.md`:** Why 7 stages instead of 12 (avoids CRM bloat; tracks Dispo/Title milestones as checklist items inside `UNDER_CONTRACT` rather than exploding the board into tiny columns).

---

## 3. Anchor Dates, Deadlines & Staleness Rules *(Core Tested Logic)*

Informed by transaction-coordinator best practices: **never bury deadlines as mystery dates—store the anchor date and rule, and compute everything dynamically.**

### A. Derived Deadlines inside `UNDER_CONTRACT`
When `effective_date` is set/changed, auto-compute (and allow manual override with reason):
- **EMD Due:** `effective_date + 3 days`
- **Inspection / Option Ends:** `effective_date + 7 days`
- **Title Clear Target:** `target_close_date - 5 days`
- **Closing Date:** `target_close_date`

### B. Deal Health / Attention Status *(pure function, priority order)*
Computed per deal relative to `now`:

1. **`HEALTHY` (Terminal)** — Stage is `CLOSED` or `DEAD`.
2. **`OVERDUE` (Red — Urgent)** — Any of:
   - `next_step_due_at < startOfToday`
   - `UNDER_CONTRACT` and an incomplete milestone (`EMD`, `Inspection`, `Title`, or `target_close_date`) is past due.
3. **`AT_RISK` (Amber — Needs Action Soon)** — Any of:
   - **No next step set** on an active deal (*"No next step = dead deal"*)
   - **Stale:** `daysSince(last_activity_at) >= stage.max_days_stale`
   - **Due within 2 days** (next step or contract milestone due in `0..2` days)
   - **`CLOSING_SOON`:** `UNDER_CONTRACT` and `target_close_date` within `0..5` days
4. **`ON_TRACK` (Green)** — Active deal with a future next step, recent activity, and no imminent deadline.

> Escalation copy uses **5 days / 2 days / Overdue** (e.g., *"Closing in 4d"*, *"Inspection ends in 2d"*, *"Follow-up 3d overdue"*), plus exact reason badges so nobody has to guess *why* a deal is flagged.

---

## 4. Roles & Core Screens

No login wall (per challenge floor)! Put a clean **`Daniel (Agent)` | `Priya (Manager)`** view switcher in the top bar (and optionally a `View as Agent` filter inside Priya's screen so you can demonstrate multi-agent data).

### Screen 1: Daniel's Workspace (Default View)
- **Top Strip — "Morning Brief" (answer Daniel's day in 30 seconds):**
  - 4 clickable filter chips: `Overdue (N)` · `Stale / No Next Step (N)` · `Due Today / Soon (N)` · `All Active (N)`
  - Mobile-friendly **Needs Attention Queue** directly above or toggleable with the **Stage Board** (`Kanban` on desktop, swipe/tabbed stage list on mobile).
- **Deal Cards (scannable, low noise):**
  - Address + City, Stage pill, **Health badge + exact reason** (*"Stale 5d · Offer Sent"* or *"Follow-up 2d overdue"*), Deal Value (`$156k` + est. spread if known), Next Step + Due Date, quick **`+ Log`** button.
- **One-Tap Deal Drawer (opens on click):**
  - Property summary (`list_price`, `arv_estimate`, `repair_estimate`, `beds/baths/sqft`, editable note that ARV/repairs are *estimates*).
  - **Stage Control Bar:** Move forward / backward / mark `DEAD` (enforces transition rules & shows clear inline prompts if required fields are missing).
  - **Next Step Editor:** Action type dropdown (`Call Seller`, `Send Offer`, `Follow Up`, `Walkthrough`, `Send Contract`, `Chase Title`, `Buyer Pitch`) + Due Date + Owner (`Daniel`, `TC`, `Title`, `Buyer`).
  - **Contract Milestones** (shown in `UNDER_CONTRACT`): EMD, Inspection, Title Clear, Closing Date — derived from `effective_date` with checkboxes.
  - **Activity Timeline:** Chronological immutable log of stage changes, notes, offers, next-step updates, and deadline changes (*answers Priya's "what happened on this deal?" without asking Daniel*).
  - **Quick Add Note** (note + optional activity type: `Call`, `Text`, `Email`, `Note` — auto-updates `last_activity_at`!).

### Screen 2: Priya's Manager View
- **Top KPI Row:**
  - `Active Deals` · `Total Pipeline Value` · `Projected Spread` · `At-Risk / Overdue` · `Closed Won` · `Dead (Lost)`
- **Pipeline by Stage Chart / Table:**
  - Deal count, total value, average days in stage, and **count of stuck/overdue deals per stage** (click any stage to drill down).
- **Conversion Funnel:**
  - Simple % conversion across `LEAD → EVALUATING → OFFER_SENT → NEGOTIATING → UNDER_CONTRACT → CLOSED` (computed from `stage_history` or stage order).
- **"Stuck & Slipped Deals" Table:**
  - Every `OVERDUE` and `AT_RISK` deal sorted by urgency: Address · Agent · Stage · Days in Stage · Issue Reason · Owner · Next Step. Clicking opens the exact same **Deal Drawer + Timeline** so Priya gets the full story without messaging Daniel.
- **Lost Reasons Breakdown:**
  - Compact count bar of `DEAD` reasons (e.g., *Inspection / Rehab Issue: 2, Price Too Far Apart: 1*).

---

## 5. Minimal Database Schema (PostgreSQL — Supabase or Neon)

Keep it lean — **4 tables** cover every requirement with real persistence across refresh and redeploys:

1. **`agents`**
   - `id`, `name` (`Daniel`, `Maya/Alex` optional second agent for Priya's view), `role` (`agent` | `manager`)
2. **`deals`**
   - `id`, `property_id` (`P001`–`P030`), `address`, `city`, `state`, `zip`, `property_type`, `beds`, `baths`, `sqft`, `year_built`, `lot_sqft`
   - `list_price`, `arv_estimate`, `repair_estimate`, `rent_estimate_monthly`, `source`
   - `seller_name`, `seller_phone`, `motivation_note`
   - `agent_id` (FK → `agents`), `stage` (enum), `lost_reason` (nullable enum)
   - `offer_price` (nullable), `expected_exit_price` (nullable, for spread)
   - `effective_date` (nullable date), `target_close_date` (nullable date), `closed_at` (nullable timestamp)
   - `emd_done` (bool), `inspection_done` (bool), `title_clear` (bool)
   - `next_step_text` (nullable), `next_step_due_at` (nullable date), `next_step_owner` (default `'Daniel'`)
   - `stage_entered_at` (timestamp), `last_activity_at` (timestamp), `created_at`, `updated_at`
3. **`deal_events`** *(immutable audit + activity timeline)*
   - `id`, `deal_id` (FK → `deals`), `actor_name`, `event_type` (`STAGE_CHANGE` | `NOTE` | `CALL` | `TEXT` | `EMAIL` | `NEXT_STEP` | `OFFER` | `MILESTONE`), `from_stage`, `to_stage`, `body`, `created_at`
4. **`stage_transitions`** *(optional — or derive straight from `deal_events` where `event_type = 'STAGE_CHANGE'` to stay even leaner!)*

> **Tip:** Deriving conversion & average-days-in-stage from `deal_events` keeps the schema to just **3 tables** (`agents`, `deals`, `deal_events`) and guarantees the timeline and metrics never drift out of sync.

---

## 6. Seed Data Plan (`data/properties.json` → 30 Realistic Deals)

Convert all **30 synthetic properties** in `data/properties.json` into realistic deals with invented sellers and dates anchored relative to *today* (so overdue/stale badges always look fresh whenever a reviewer opens the link!):

| Bucket | Count | Purpose in demo |
| --- | --- | --- |
| **Overdue active deals** | ~5 | Past `next_step_due_at` or missed `EMD`/`Inspection` deadline — proves red alerts work |
| **Stale / no next step** | ~5 | Quiet for 4–12 days past stage threshold, or blank `next_step_text` — proves amber alerts work |
| **Healthy active deals** | ~13 | Spread cleanly across `LEAD`, `EVALUATING`, `OFFER_SENT`, `NEGOTIATING`, `UNDER_CONTRACT` (incl. 2 closing in ≤5 days) |
| **Closed won** | ~3 | Gives Priya real closed counts, value, and spread |
| **Dead / Lost** | ~4 | Distinct `lost_reason` values + realistic final timeline notes (e.g., *"Inspection — foundation crack $28k"*) |

Add a **second agent** (say, *Marco*, owning ~8 of the 30 deals) so **Daniel** sees his ~22 deals while **Priya** genuinely sees *everyone's* 30 deals—a subtle touch that nails the brief's *"Daniel sees his deals. Priya sees everyone's."*

---

## 7. Core Logic to Unit Test (`Vitest` / `Jest` / `pytest`)

Write focused, fast tests on pure domain modules (`lib/pipeline.ts` or `domain/pipeline.py`):
1. **Transition validator:** Allows valid forward steps, direct skips with required fields, valid backward steps, `DEAD` with required `lost_reason`, reopening from `DEAD`. Blocks `LEAD → UNDER_CONTRACT`, `LEAD → CLOSED`, `OFFER_SENT` without `offer_price`, `DEAD` without `lost_reason`, and any transition out of `CLOSED`.
2. **Staleness & health evaluator:** Terminal deals never stale; past-due `next_step_due_at` → `OVERDUE`; missing next step on active deal → `AT_RISK`; `days_since_activity >= max_days_stale` varies correctly by stage (`LEAD` at 2d vs `UNDER_CONTRACT` at 4d); `UNDER_CONTRACT` closing in ≤5d → `CLOSING_SOON` / `AT_RISK`; overdue milestone → `OVERDUE`.
3. **Contract deadline calculator:** Given `effective_date` and `target_close_date`, computes `EMD (+3d)`, `Inspection (+7d)`, `Title Clear (close - 5d)`, and recomputes cleanly when `effective_date` shifts.
4. **Priya's pipeline aggregator:** Totals counts, pipeline value, spread, stuck deals, and stage breakdown accurately (excludes `DEAD` from active pipeline value!).

---

## 8. Suggested Fast Stack & 4–6 Hour Plan

- **Stack:** Next.js (App Router, TypeScript) + Tailwind CSS + **Neon/Supabase Postgres** (via Drizzle or Prisma) + **Vercel** + **Vitest**. *(TypeScript + Postgres also aligns directly with New Western's real stack.)*
- **Hour 0–1 (Walking Skeleton + Deploy):** Clone `data/properties.json`, scaffold app, connect Postgres, write seed script (30 deals + `deal_events`), **deploy live URL early**.
- **Hour 1–2 (Domain Rules + Tests):** Implement pure `pipeline.ts` (stages, transitions, deadlines, health/staleness, aggregations) + unit tests passing.
- **Hour 2–3.5 (Daniel's Flow):** Morning Brief strip, Needs Attention queue + Stage Board, Deal Drawer (stage moves w/ validation, add note, next step + date, contract milestones, activity timeline). Persist every mutation to Postgres.
- **Hour 3.5–4.5 (Priya's View + Mobile):** Stage counts/value chart, stuck/overdue table, lost-reasons bar, agent filter, check 390px mobile layout.
- **Hour 4.5–5.5 (Polish, Logs & Video):** Run tests, verify live deploy survives refresh & redeploy, fill `README.md`, `DECISION_LOG.md`, `AI_LOG.md` (with 1 real AI mistake + how you caught it), export AI transcripts, record 3–5 min video walkthrough.

---

## 9. What to Deliberately Cut *(put in `DECISION_LOG.md`)*

- **Real authentication / SSO** (replaced with instant `Daniel | Priya` switcher so reviewers aren't blocked by a login wall).
- **Live SMS/email sending or MLS/Title integrations** (activity notes simulate calls/texts cleanly).
- **Drag-and-drop Kanban physics** if it eats time (clean one-tap stage action buttons + mobile dropdown are *faster* for an agent on a phone anyway!).
- **Full spreadsheet CSV importer** (Track 3's job, not Track 2's).
- **Custom workflow/stage builder** (hardcode the 7 defended stages; don't gold-plate).

### One High-Leverage Stretch (only if ahead of schedule)
- **AI-drafted follow-up SMS/email** inside the Deal Drawer for overdue/stale deals — Daniel reviews/edits, then clicks *"Log as Sent"* (writes to `deal_events` and resets `last_activity_at`). Fits New Western's AI-first culture without hiding automation from the user.
