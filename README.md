<p align="center">
  <img src="docs/assets/cover.png" alt="Court Filing Analytics, beside an Indiana courthouse drawn in ASCII characters." width="960">
</p>

# Court Filing Analytics

A small web tool for Indiana trial courts. Clerks tag why a filing from someone without a lawyer was rejected, and court leaders see which problems are most common and whether a fix helped.

**Live demo:** https://huggingface.co/spaces/2imi9/filing-problem-tracker

> [!NOTE]
> Student prototype for Northeastern CS4535 AI for Impact, Team 1. Not affiliated with the Indiana courts. All data is made up, and it gives no legal advice.

## What it does

- **Dashboard.** The demo opens here, in five tabs (Overview, Problems, Counties, Forms, Over time), each section with a one-line "helps you" note. It covers a made-up sample across 83 of Indiana's 92 counties (~90% of the state), with quantile county map shading and hover readouts, county benchmarks, outcomes by problem and co-occurring problems, a sortable/searchable county table with side-by-side comparison, expandable form breakdowns, a monthly trend chart and time-of-day rejection shares, cross-filtering with shareable URLs, light/dark themes, before/after change impact (in counts or shares sent back, with rest-of-state comparison), and CSV or PDF exports.
- **Before and after.** Whether a change, such as a revised form, reduced a problem.
- **Tag a filing.** A clerk picks the county, date, case type and form, types a short note (with live personal-data warnings), accepts or changes the suggested problem (or uses number-key shortcuts), and saves with Undo. No names or case numbers.
- **Import past filings.** Paste, drop, or upload a spreadsheet export with any column names, try the made-up Odyssey-style export, or preview a simulated Odyssey sync from the planned Odyssey & e-filing connection panel. The tool sorts each typed reason into the same problem list (deduplicating identical reasons before calling Kev), supports status filtering and bulk hand fixes, exports cleaned CSVs, masks names, phone numbers, emails and case numbers as a mosaic, and lets the dashboard show only those rows.

It sits next to Odyssey and e-filing and never connects to them. Today it reads a CSV export; the Import step shows how it could later read from the court data warehouse or an e-filing link.

## What's where

The repo has two parts. The **demo** is the page behind the live link, and it is where new features land first. The **app** is the same tool built with Next.js, sign-in and a database; it is not deployed.

| Folder | What it holds |
|---|---|
| `demo/` | **Demo.** `page.html`, `styles.css` and the numbered files in `js/`, joined in name order into one page. |
| `space/` | **Demo.** The Hugging Face Space: a small server that serves the demo next to Kev. |
| `src/`, `supabase/`, `tests/`, `e2e/` | **App.** The Next.js app, its database setup and its tests. |
| `scripts/` | Build the demo, run it with Kev on a Mac, check the Space, plus the app's bundle check and seed generator. |
| `docs/assets/` | README images. The mark and header picture are also copied into the demo build. |
| `specs/` | Spec, plan and decisions. |

## Run the demo

```bash
sh scripts/build-space.sh
```

Open `space-build/index.html`. Each merge to `main` updates the Hugging Face Space.

## Run the app

```bash
npm ci
npm run dev
```

Open http://localhost:3000 and choose a demo role. With no settings the app runs on made-up data, so it needs no accounts, database or keys.

- **Supabase mode.** Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`) and apply `supabase/migrations` to run on Postgres with invite-only sign-in.
- **Checks.** `npm run verify` runs lint, type checking, unit and access-rule tests, a build, the bundle check and the browser tests.

The [quickstart](specs/001-filing-problem-tracker/quickstart.md) has the settings and the steps.

## Where AI is used

When a decision model is running, [Kev-0.8B](https://huggingface.co/jaredpalmer/kev-0.8b) on a Mac or the Hugging Face Space (see the [quickstart](specs/001-filing-problem-tracker/quickstart.md)), it suggests a problem while a clerk types a note and sorts the import rows the keyword rules cannot. It picks a problem and a reason from a fixed list and writes nothing of its own; each AI tag is labelled. The clerk accepts or changes every suggestion, and names and case numbers are taken out of a note before it is sent. The dashboard uses no AI, and every number is counted by code. On the Space, the dashboard's chat panel is a preview of a proposed AI feature: code writes its summary and answers from the counts, and it says so. Copies without a model (opening the HTML file on its own) run no AI: their suggestions come from keyword rules and say so.

## Docs

The project follows [GitHub Spec Kit](https://github.com/github/spec-kit).

- [Constitution](.specify/memory/constitution.md): the rules every change must meet.
- [Spec](specs/001-filing-problem-tracker/spec.md): user stories and requirements.
- [Plan](specs/001-filing-problem-tracker/plan.md): architecture, stack and security model.
- [Research](specs/001-filing-problem-tracker/research.md): decisions, credits and licences of third-party material.
- [Data model](specs/001-filing-problem-tracker/data-model.md): tables and access rules.
- [Quickstart](specs/001-filing-problem-tracker/quickstart.md): run, settings, checks, deploy and how to go back to a release.
- Contracts: [HTTP API](specs/001-filing-problem-tracker/contracts/http-api.md), [AI](specs/001-filing-problem-tracker/contracts/ai.md), [pages and design tokens](specs/001-filing-problem-tracker/contracts/ui.md).
- [Tasks](specs/001-filing-problem-tracker/tasks.md): build steps.
