# Claude Code Review Agent Transcript

Exported chronologically from the independent Claude Code review subagent (`agent-a037471fec2eff000.jsonl`) that audited `deal-pipeline` against `docs/TRACK2_SPEC.md` and surfaced the bugs documented in `AI_LOG.md`.

---

## User (2026-12-22 23:03:08 UTC)

Review the Next.js 16 app at /Users/rishits/intern-build-challenge/deal-pipeline against its spec /Users/rishits/intern-build-challenge/TRACK2_SPEC.md. Read-only: do not edit files, do not run servers, builds, or db scripts (an embedded single-process DB is in use); you may run `pnpm test`. Focus on src/domain, src/server, src/db, src/seed, src/components/drawer, src/app. Look for real bugs: wrong rules versus spec, date/timezone errors, data loss, race conditions, broken UI states, and security issues beyond the deliberate no-auth design (the spec requires no login; viewerId from the client is a demo convenience). Skip style nits. Report at most 8 findings, most severe first, each with file:line, a concrete failing scenario, and a suggested fix. Say explicitly if a spec requirement is unimplemented.

---

## Assistant (2026-12-22 23:03:10 UTC)

**Tools used:**
- `Bash`: `cat /Users/rishits/intern-build-challenge/TRACK2_SPEC.md; cd /Users/rishits/intern-build-c…`

---

## Assistant (2026-12-22 23:03:11 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline/src; cat domain/*.ts`

---

## Assistant (2026-12-22 23:03:11 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline/src; cat server/*.ts db/*.ts`

---

## Assistant (2026-12-22 23:03:12 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline/src; cat components/drawer/*.ts* ap…`

---

## Assistant (2026-12-22 23:03:12 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline/src; cat seed/*.ts components/*.tsx…`

---

## Assistant (2026-12-22 23:03:16 UTC)

**Tools used:**
- `Read`: `/Users/rishits/.claude/projects/-Users-rishits-intern-build-challenge/7a8ac8ba-828b-4447-86f9-973b341f0808/tool-results/bj7xapjyt.txt`

---

## Assistant (2026-12-22 23:03:16 UTC)

**Tools used:**
- `Read`: `/Users/rishits/.claude/projects/-Users-rishits-intern-build-challenge/7a8ac8ba-828b-4447-86f9-973b341f0808/tool-results/b7beud5uu.txt`

---

## Assistant (2026-12-22 23:03:59 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge; ls . deal-pipeline deal-pipeline/scripts deal-pi…`

---

## Assistant (2026-12-22 23:04:01 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline; sed -n 117,135p node_modules/next/…`

---

## Assistant (2026-12-22 23:04:16 UTC)

**Tools used:**
- `Bash`: `cd /Users/rishits/intern-build-challenge/deal-pipeline/src; grep -n 'function getContractP…`

---

## Assistant (2026-12-22 23:04:28 UTC)

I found five real bugs, listed below in order of severity. `pnpm test` passes (74/74), but none of these scenarios appear to be covered. I found them by reading the code and did not run the app. Paths are relative to `/Users/rishits/intern-build-challenge/deal-pipeline/`.

### 1. HIGH: Re-signing a contract keeps the old "done" checkboxes
`src/server/deal-service.ts:267-276`, `src/domain/milestones.ts:96`

**Scenario:**
1. A deal is Under Contract with EMD and Inspection checked off.
2. It moves back to Negotiating. Those flags stay on the deal.
3. It is re-signed with a new effective date. Deadlines are recalculated and overrides cleared, but `emdDone`, `inspectionDone` and `titleClear` stay `true`.

The new EMD and inspection deadlines show as done and never raise an alert.

**Fix:** In `getContractPatch`, reset the done flags when a deal re-enters Under Contract with a new effective date, and reset `titleClear` too if title work must be redone. An amendment that keeps the same date can keep them. Add a test for this round trip.

### 2. HIGH: Saving a stale form silently reverts newer values
`src/server/actions.ts:109`, `src/server/deal-service.ts:133`, `src/components/drawer/stage-control.tsx:103`

**Scenario with two users:** Daniel has a drawer open. Priya changes the offer from $100k to $120k. Daniel edits only ARV and saves. His form sends all four numbers, so the offer goes back to $100k. The row lock doesn't prevent this because the stale value arrives as ordinary input.

**Scenario with one user:** Open "Move to Negotiating", which prefills the offer at $100k. Update the offer to $120k in Numbers, then submit the move. The offer reverts to $100k.

**Fix:** Send the deal's `updatedAt` as a hidden field and reject the save inside `changeDeal` if it no longer matches. Also remount `StageControl`'s form when `updatedAt` changes.

### 3. MEDIUM: Saving one form wipes unsaved input in others
`src/components/drawer/deal-drawer.tsx:43, 78, 95`

**Scenario:** Daniel picks a next-step action and date, or types new numbers. Before saving, he logs the call he just made. `updatedAt` changes, so `NextStepForm` and `NumbersPanel` remount. His entries are gone and "Edit numbers" closes.

**Fix:** Key each form on only the values it edits, for example `${deal.nextStepText}|${deal.nextStepDueAt}|${deal.nextStepOwner}`. If you add the version check from finding 2, make sure an untouched form still picks up the new version.

### 4. MEDIUM: The effective date is guessed, and future dates are accepted
`src/components/drawer/stage-control.tsx:115`, `src/domain/transitions.ts:102`

**Scenario:** The contract was signed last Monday and Daniel records it on Friday. The field is prefilled with today, so he can accept it without noticing. EMD and inspection deadlines then land four days late, which is the "anchored to the wrong date" failure the spec calls out. A mistyped date next month is also accepted, on both the move and "Change a date", and pushes every alert out.

**Fix:** Leave the field empty for a new contract. Reject effective dates after today's business date in both `moveStage` and `changeDeadline`.

### 5. MEDIUM: "Try again" on the error page doesn't reload the data
`src/app/error.tsx:3,10`

**Scenario:** The database is waking up and the page fails to load. The user taps "Try again". In Next 16, `reset()` re-renders without fetching again, so the server error stays on screen even after the database is ready.

**Fix:** Use the `retry` prop instead. The bundled docs (`file-conventions/error.md`) say it re-fetches and re-renders.

### Unimplemented spec requirements
- **`DECISION_LOG.md` and `AI_LOG.md`** (§8, §9) are missing. `docs/` is empty.
- **`README.md`** is still the unedited `create-next-app` text. It doesn't cover database setup, seeding or tests.
- **Live URL and video** (§8): I couldn't verify either from the code.
- **Creating a new lead:** there is no way to do it in the app. The spec's screen list doesn't explicitly ask for it, but its story starts with "lead comes in".

The AI-drafted follow-up is also absent, but the spec lists it as an optional stretch.

### Review summary

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0     | pass   |
| HIGH     | 2     | warn   |
| MEDIUM   | 3     | info   |
| LOW      | 0     | pass   |

**Verdict: WARNING.** Fix findings 1 and 2 before merging, and write the missing documents before submitting. I found no security issues worth reporting beyond the no-login design. Be aware that on a public URL, that design lets any visitor use "Reset demo data" to erase everyone's changes.

---
