# AI Log

> Drafted by AI. It covers only the build session. TODO items need the author.

## Tools I used

- **Claude Code (Claude Opus 5.6):** built the app, tests and first drafts of these documents.
- **A separate Claude Code review agent:** reviewed the code against the spec.
- **Antigravity / Orca (Gemini Helium + browser subagent):** analyzed the challenge repo, researched New Western's operating model and Reddit practitioner threads across all three tracks, drafted `docs/TRACK2_SPEC.md`, initialized Git, added `SUBMISSION.md`, and published the repository.
- TODO: confirm any other tools used for ideas or deployment.

## Three prompts that mattered

1. "Could you go ahead and build the track two spec.md": the whole build ran from the written spec.
2. The review prompt, sent by Claude Code to its review agent: compare the code with the spec and report
   real bugs with a failing scenario. It found five. All were fixed.
3. Researching New Western's real acquisitions/dispositions model and Reddit transaction-coordinator pain points to shape `docs/TRACK2_SPEC.md` (anchor dates, 5d/2d/overdue escalation, and keeping `DEAD` reasons as a fixed dropdown).

## Where the AI was wrong

- **Half baths.** It made `baths` a whole-number column without checking the data, which has 1.5.
  Seeding crashed. The column is now a decimal.
- **Re-signed contracts looked finished.** After a renegotiation and a new signature, the old EMD and
  inspection ticks stayed on, so the new deadlines would never have raised an alert. All 74 tests passed
  with this bug in place. Review caught it, and tests now cover it.
- **Old forms undid newer changes.** Saving ARV from an old tab also sent back the old offer price. Such
  saves are now refused. A two-tab browser test covers it.
- **The effective date was prefilled with today.** Accepting it for a contract signed days ago would
  shift every deadline, the exact failure the spec warns about.
- **"Try again" didn't reload.** The error page used an API that doesn't re-fetch. Checked against the
  installed Next.js docs and replaced.
- **Saving one form cleared the others.** Logging a call erased an unsaved next step.

## How the work was verified

- 78 unit and integration tests. One checks all 49 stage pairs against the allowed list; others check
  each stage's stale limit on the day and the day before.
- 20 browser tests at desktop and 390px, including refresh and widths from 320px to 1440px.
- The integration and browser tests also pass on a local Postgres server, not only the embedded one.
- Screenshots of both views and the deal panel at both sizes.
- TODO: what the author checked by hand.

## What I did without AI

TODO

## Full history

TODO: export the Claude Code and Orca/Antigravity transcripts into [`ai-history/`](ai-history/README.md) and link them here.
