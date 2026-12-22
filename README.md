# Deal Pipeline

Keeps Daniel, an acquisitions agent with about 30 deals, from missing follow-ups and deadlines, and
shows his manager Priya where every deal stands without a status meeting.

- **Live URL:** TODO
- **Track:** 2, Agent Deal Pipeline
- **Video walkthrough:** TODO

## What to click first

1. The app opens as **Daniel**. The headline says how many deals are overdue, and the queue lists them
   most urgent first. Each tag gives the exact reason, such as "EMD 2d overdue".
2. Open a deal. Log a call, set a next step, or move its stage. The form asks only for what that move
   needs.
3. Choose **Stage board** to see all his deals by stage.
4. Switch to **Priya** (top right) for value by stage, stuck deals across agents, conversion and lost
   reasons. Open any deal to read its full history.

There is no login. **Reset demo data** in the footer restores the 30 demo deals with current dates,
and erases everyone's changes.

## The rules

| Stage          | Stale after | Needed to enter                                  |
| -------------- | ----------- | ------------------------------------------------ |
| Lead           | 2 days      |                                                  |
| Evaluating     | 3 days      | Seller motivation or a contact note              |
| Offer Sent     | 3 days      | Offer price                                      |
| Negotiating    | 2 days      | Offer price and a note                           |
| Under Contract | 4 days      | Offer price, effective date, target closing date |
| Closed         | never       | Date closed. Locked afterwards                   |
| Dead           | never       | Reason from a fixed list. Can reopen with a note |

- **Overdue:** the next step or a contract deadline has passed.
- **At risk:** no next step, stale, something due within 2 days, or closing within 5 days.
- **Contract deadlines:** EMD is effective date + 3 days, inspection is effective date + 7, and title
  clear is closing date − 5. Any date can be changed by hand with a reason.
- **Deal value** is the offer price, or the list price before an offer. **Spread** is expected exit
  minus offer. **Maximum offer** is 70% of ARV, less repairs and an assumed $10,000 fee.
- "Today" means today in US Central time, wherever the server runs.

## Running locally

Needs Node 22+ and pnpm. No database install: local data lives in an embedded Postgres folder.

```bash
pnpm install
cp .env.example .env
pnpm db:setup      # creates tables and adds the demo deals if the database is empty
pnpm dev           # http://localhost:3000
```

Stop the server before running a `db:` command locally, because embedded Postgres allows one process
at a time. `pnpm db:reset` replaces all data.

`DATABASE_URL` is the only environment variable.

## Tests

```bash
pnpm test          # rules, metrics, seed data, and saving against embedded Postgres
pnpm test:e2e      # full flows at desktop and 390px (first run: pnpm exec playwright install chromium)
```

Set `TEST_DATABASE_URL` to run either against a Postgres server. **The tests erase that database.**

## Deploying (Vercel with Neon or Supabase)

1. Create a Postgres database and copy its pooled connection string.
2. Load it once: `DATABASE_URL='postgres://…' pnpm db:setup`.
3. Import the repo in Vercel with this folder as the root, set `DATABASE_URL`, and deploy.

Run `db:migrate` again after any schema change. Deploys never touch data.

## Architecture

```
src/domain/      Pure rules: stages, transitions, deadlines, health, metrics. No I/O.
src/server/      Queries, transactional changes, and the server actions that validate input
src/db/          Schema and connection
src/seed/        The 30 demo deals, dated relative to today
src/components/  UI, with drawer/ for one deal and manager/ for Priya
src/app/         The two pages
```

Next.js, TypeScript, Drizzle and Postgres. Every change updates the deal and appends to `deal_events`
in one transaction, and Priya's conversion and days-in-stage come from those same events.

See [DECISION_LOG.md](DECISION_LOG.md) and [AI_LOG.md](AI_LOG.md).

## Known limitations

- New leads can't be added in the app yet. Deals come from the demo data.
- Anyone with the URL can change or reset the data, as either person.
- Demo dates age. A week after seeding most deals look overdue until someone resets the demo.
- Staleness counts calendar days, so weekends count.
- An unfinished form is lost if the deal panel is closed.
