# Decision Log

> Drafted by AI from the spec and the build. Items marked TODO need the author.

## The user and the problem

Daniel works about 30 deals from a spreadsheet, texts and sticky notes, so follow-ups slip. Success is
knowing his day within 30 seconds of opening the app. Priya can't see where deals stand without asking
him. Success for her is never having to ask.

## Decisions

1. **Product: open on a ranked queue, not the board.** Options: Kanban first, or attention first. A
   board shows where deals are; Daniel's morning question is what to do. The board is one tap away.
2. **Product: seven stages.** Options: 7, or about 12 with columns for title, inspection and
   dispositions. Those run in parallel inside a contract, so they are deadlines on Under Contract, not
   columns.
3. **Product: rescheduling doesn't count as activity.** Options: any edit resets the stale clock, or
   only real progress does. If snoozing reset it, a quiet deal could be hidden forever. For the same
   reason, Priya's own notes don't reset it.
4. **Technical: store anchor dates and compute deadlines.** Options: save each deadline, or derive it.
   Derived dates move when the effective date moves. Hand-set dates are stored separately, and moving
   the anchor clears them because they were agreed against the old one.
5. **Hosting: Postgres on a managed host, app on Vercel.** Options: SQLite on the app host, or managed
   Postgres. Serverless disks don't persist. TODO: confirm once deployed.

## Where the build differs from the spec

- `deals` has three extra columns for hand-set deadlines, which the spec's schema had no place for.
- `closed_at` is a date, not a timestamp, so it can't shift a day between time zones.
- The two "closing in 5 days or less" deals listed as healthy show as At risk, because the health rules
  say so.
- The effective date starts blank and can't be in the future. Prefilling today invites the wrong anchor.
- Agents can only change their own deals. Priya can change any, and the timeline shows who did it.
- Re-signing with a new effective date reopens the contract checklist.
- A save based on out-of-date values is refused instead of overwriting newer ones.

## Assumptions

- One time zone (US Central) fits everyone. If not, each agent needs their own.
- Stale thresholds are reasonable guesses. Real response data should replace them.
- One agent owns each deal, and each property has one deal.

## What I cut

- **Login:** the brief wants no login wall. The switcher shows both roles.
- **Real texts, email, MLS or title integrations:** logging the contact is enough to test the workflow.
- **Drag and drop:** buttons work better on a phone and can ask for the required fields.
- **Stage editor and CSV import:** neither helps Daniel's morning.
- **AI-drafted follow-ups:** the spec's stretch goal. Not started.
- **Adding a lead in the app:** not in the spec's screens, but the first thing to build next.

## What broke

- **Seeding failed:** `baths` was a whole-number column and the data has 1.5 baths. Now a decimal.
- **The page scrolled sideways at 320px:** a browser test caught the header. Fixed.
- **Review found five bugs the tests missed:** see [AI_LOG.md](AI_LOG.md).
- **Deployment:** TODO

## Hosting and cost

TODO after deploying: host, database, monthly cost. Likely first limits with 1,000 users: database
connections (5 per app instance, through a pooler), then loading every deal on each page view.

## If I had one more week

1. Add a lead from the app, because the pipeline can't grow without it.
2. Login with roles, because the role checks currently trust the browser.
3. A morning email or text with the queue, so a deal can't slip on a day Daniel doesn't open the app.
