# Contract: pages and design system

The approved look is the demo in `demo/`. The app matches it, and adds the pages the demo does not have.

## Frame

- **Header**: a soft navy band (`#172554`) with the courthouse picture `docs/assets/courthouse-ascii-hero.jpg` under a navy wash. The project's own courthouse mark (`docs/assets/mark.svg`) sits to the left of a large "Court Filing Analytics" title, with one small intro line below. In demo mode a small yellow monospace line reads "PROTOTYPE. ALL DATA IS MADE UP.", with no box around it. From 1280px up the header block shifts 48px left. No official Indiana court seal or logo is used anywhere.
- **Tabs**: one tab bar, pinned to the top while the page scrolls. Each tab is a circled number and a label; the active tab's circle is filled navy. Tabs are numbered by position among the pages the role can open:

  | Role | Tabs |
  |---|---|
  | Clerk | 1 Tag a filing, 2 Import, 3 Dashboard, 4 Workspace, 5 How it's used |
  | Leader | 1 Dashboard, 2 Workspace, 3 How it's used |
  | Admin | 1 Tag a filing, 2 Import, 3 Dashboard, 4 Workspace, 5 How it's used, 6 Admin |

  (demo) The demo has no roles: its tabs are 1 Dashboard, 2 Tag a filing, 3 Import, and it opens on the Dashboard. A light and dark theme toggle sits at the right end of the bar.

  The account menu and the light and dark switch sit at the right end of the bar. Tabs never wrap: on a narrow screen the row scrolls sideways and the page does not. Changing page while scrolled past the header keeps the bar at the top and starts the new page at its first line. There is no sidebar and no bottom bar.
- **Page body**: one intro sentence that fits on one line on desktop, then sections separated by plain rules with EB Garamond headings. No card frames around sections.
- **Footer**: "Student prototype for CS4535 AI for Impact, Team 1. Not affiliated with the Indiana courts. Counties are real; every number and entry is made up. This tool does not give legal advice."

## Pages

Clerks land on Tag a filing, leaders and admins on Dashboard. A page a role cannot use says so instead of showing its controls.

| Path | Page | What is on it |
|---|---|---|
| `/login` | Sign in | Demo mode: choose a demo role. Supabase mode: ask for a sign-in link by work email. |
| `/auth/confirm` | Finish signing in | Where an emailed link lands; a Sign in button completes it. |
| `/log` | Tag a filing | County (fixed for a clerk; in the demo, all 92 Indiana counties alphabetically and remembered per desk), filing date, case type, form, optional note with a live personal-data warning (in the prototype, above the problems with a live suggestion), problems (with optional 1–0 number-key shortcuts and Enter to save), outcome, Save tags, then recent entries persisted in browser storage with Undo / Remove. |
| `/import` | Import | Paste, drop, or upload a CSV, sort it, filter the preview (`All`, `Needs review`, `By Kev`, `By hand`, `Privacy masked`), review the preview and the rows left out, add the rows or download a cleaned & sorted CSV. Rows that need review are listed below. In the demo, a "Needs review" row has a "Pick a problem" text link and every other row a "Change" link. Either opens the problems as square chips (several may be ticked, plus an option to apply to all rows with the same reason) with Save and Cancel; nothing is saved before Save, and Escape cancels. Identical leftover reasons are deduplicated before calling Kev, with a Stop button while running. A planned **Odyssey & e-filing connection** section documents the excluded personal columns and lets users preview a simulated Odyssey sync. |
| `/dashboard` | Dashboard | Filters, four key numbers, most common problems, outcomes, county by problem table, forms table, before and after a change, optional AI summary. |
| `/workspace` | Workspace | A request box that opens live panels, an add-panel menu that needs no AI, and saved folders. Panels can be filtered, resized (small, wide, large), moved by drag or keyboard, minimized, duplicated and closed. |
| `/how-it-works` | How it's used | Three short scenarios: a clerk tags what was wrong, a court leader sees the pattern, the court checks whether a change helped. |
| `/admin` | Admin | Record and delete changes, read the audit log, reset the demo data. Admins only. |

## Controls

- **Dropdowns** start on a general choice ("Select case type", "Select form"). The form list is disabled until a case type is chosen, and a case type with one form selects it. A county fixed by the account stays fixed.
- **Problem choices** are square checkbox rows: 4px radius, a 16px square mark, and when chosen a soft accent background, an accent border and a navy tick. Keys 1 to 9 toggle them unless the person turns that off; Enter saves.
- **Outcome choices** are radio rows: a round mark that fills as a 5px ring in the outcome's colour.
- **Outcome labels in lists** are a coloured dot and one short word inside a thin neutral outline, all the same width so dots and words line up: "Pass" (Fixed at counter, green), "Fix" (Returned to fix, gold), "Reject" (Rejected, red). Screen readers get the full outcome name. This is the only capsule shape in the app.
- **Suggestions**: under the note on Tag a filing, plain text with no box: a small label ("Kev (AI) suggests" or "Keyword rules suggest"), the problem in bold with its confidence in brackets, one muted "Because ..." line, then one quiet Accept button with "Show reasoning" beside it when the model wrote any. There is no Change button: the clerk ignores the suggestion and ticks other problems. The small line under the note that names the AI on this copy hides while a suggestion shows, since the label says where it came from. A privacy line appears only when names or numbers were taken out of the note.
- **Buttons**: one gold button per screen, for the main action, and as few buttons as possible. Everything else is quiet, and a secondary step is a text link (Clear, Show all counties, Show the made-up sample, the map's shading) rather than a button. On Import, once the preview shows, "Sort into categories" turns quiet and "Show these rows on the dashboard" is the gold one.
- **Forms**: a failed save shows an error summary at the top that takes focus and links to each field, and inline errors stay. Every save shows that it is working, then success or an error with a way to recover.

## Dashboard

- The four key numbers are one row split by thin dividers, not four cards, and their values share a baseline.
- Bar lists are sorted from most to least with the value printed beside each bar.
- The county table prints the number in every cell, and its shading stays light enough for dark text.
- The before and after chart has a dashed "Change" marker drawn over the gridlines and no area fill.
- Every chart has a data table and a one-sentence summary. Charts are plain SVG.
- **Dashboard tabs (demo)**: under the filters, one row of plain tab words: Overview (county map, key numbers, Where to act first with impact estimates & filter links, Trends with monthly chart links), Problems (clickable most common problems to cross-filter, what happened to filings sent back, outcomes by problem stacked bar table, and problems that happen together), Counties (searchable, region/size-filterable, sortable problems-by-county table with a pinned statewide benchmark row and side-by-side 2–3 county comparison), Forms (sortable problems by form with expandable drill-down rows), Over time (monthly trend line chart with recorded change markers and data table, when filings were sent in counts or share sent back plus after-hours spike callout, and before/after a change in count or share with optional rest-of-state comparison). Arrow keys move between tabs. Each section has one muted "Helps you ..." line under its heading. Print shows every tab.
- **Number or Share (demo)**: "Show as: Number, Share" as two plain words, the chosen one bold and underlined, on Map shading, Most common problems, Problems by county, Monthly trend chart, Time-of-day table, and Before and after.
- **Trends (demo)**: the last three full months against the three before (fewer when the range is short): the overall pace, the problem that grew most and the one that fell most (only with enough filings), and a three-month forecast at the recent pace. A month the data stops early in is left out and named.
- **Mark your own change (demo)**: a link under Before and after opens a short form (what changed, date, county, case type, optional form, problem). The change joins the list, is kept in this browser only, can be removed, and works on imported rows too. Its name goes through the same personal-data scrub as the Tag note.
- **Wording (demo)**: "sent back" instead of "flagged" everywhere a person reads it.
- **Filters & URL sync (demo)**: County, Case type, Problem, From, and To filters with Export beside them, active filter chips with Reset filters, and URL hash parameter sync (`#dashboard?county=...`) with a "Copy shareable link" item in Export. On a wide screen they stay under the tab bar while the page scrolls, with a thin line underneath once held there; on a phone they scroll away and sit two to a row.
- **County map (demo)**: the largest thing on the dashboard, right under the filters: all 92 Indiana counties as SVG paths. The made-up sample populates 83 of 92 counties (~90% of the state) across 8 regions and 3 size tiers (Metro, Mid-size, Rural), leaving 9 unpopulated for the no-data state; imported data populates every matched county. Counties with data are shaded in five quantile steps of navy by flagged filings or by share sent back, with a hover/focus readout bar and a county search jump box; labels are printed inside counties large enough to hold them without crowding. Clicking a county selects it and shows its breakdown (including region/tier, statewide benchmark, standout problem, clickable top problems, outcome split, and monthly bar chart).
- **Own data (demo)**: Import reads any CSV: the page guesses which columns hold the date, time, county or court, case type, form, reason and status, and folds them into one line ("Columns read: date sent, county or court, ... Change") that opens the dropdowns to correct; it opens by itself when the date or reason is missing. Other columns are never read, and columns holding numbers, titles or people are never guessed. A status column lets accepted filings count; statuses that say not decided yet (pending, under review, cancelled) are left out and counted in the preview summary. Times with a zone are read as Indiana (Indianapolis) time, and a date written as midnight counts as having no time. Only the cleaned reason, plus a case type or form from the tracker's own lists, ever goes to the model. "Show these rows on the dashboard" replaces the made-up sample with the imported rows (any dates, any Indiana county, matched by name from a court location) and opens the dashboard. A line under the dashboard intro says which data is showing (and how many reasons went to the model, if any), with a link back to the sample. Filings logged on the Tag tab always join the sample. A simulated Odyssey sync preview and a bigger made-up export are one click away.
- **Shares, times and where to act first (demo)**: when accepted filings are known, the first KPI, county breakdown, county table, form table, monthly trend, time-of-day table, and before/after chart also show the share of filings sent that were flagged, counted only over rows with a known status (rows from a file with no status column and filings logged on the Tag tab are left out of shares; "n/a" where none are known). "When flagged filings were sent" is a day-by-time-of-day table (office hours 8 am to 5 pm, toggleable between counts and share sent back, plus an after-hours problem callout), or days only when there are no times. "Where to act first" lists up to four findings from fixed rules with no AI, each with the counts behind it, an impact estimate where applicable, a filter shortcut link, and one possible fix.
- **Exports**: one quiet "Export" button beside the filters opens a short list; choosing an item, pressing Escape or clicking elsewhere closes it. "Filings shown (CSV)" writes one row per flagged filing that matches the filters (date, time, county, case type, form, problems, outcome, source); "County counts (CSV)" writes one row per county with a count per problem and outcome, plus filings sent when known; "All filings, no filters (CSV)" writes every filing, accepted ones included, ignoring the filters; "Print or save as PDF" prints the dashboard without the header, tabs or buttons; "Copy shareable link" copies the filtered dashboard URL. CSV cells guard against spreadsheet formula injection. Exports never include notes or raw import reasons.
- The AI summary is plain text, never a card with a coloured edge. With AI off it is at most one quiet line.

## Design tokens

Defined once as CSS variables in `src/app/globals.css`. Dark applies when the system asks for it or when the person picks it.

| Role | Light | Dark |
|---|---|---|
| Page background | `#F8FAFC` | `#0B1220` |
| Surface | `#FFFFFF` | `#111A2B` |
| Text | `#0F172A` | `#E5EAF2` |
| Secondary text | `#475569` | `#A3B2C9` |
| Quiet fill | `#E9EEF5` | `#1A2640` |
| Rule and hairline | `#CBD5E1` | `#2C3A55` |
| Field border | `#64748B` | `#7C8BA3` |
| Accent (navy): tabs, links, selected state, focus ring, charts | `#1E3A8A` | `#9DBBF7` |
| Accent, soft: chosen checkbox row | `#E0E8F7` | `#1B2A4A` |
| Main action (gold) | `#B45309` | `#F0A64B` |
| Good: Fixed at counter, a drop | `#166534` | `#7FC28B` |
| Caution | `#92400E` | `#E6AE5A` |
| Bad: Rejected, errors | `#B91C1C` | `#F29A93` |
| Header band | `#172554` | `#172554` |

- **Type**: headings in EB Garamond, text in Lato, numbers, dates and data in IBM Plex Mono with tabular figures. Fonts are self-hosted from `src/fonts`. Body text is 16px or larger.
- **Shape**: 4px radius on fields, buttons and checkbox rows. Hairline borders. No shadows for decoration.
- **Motion**: colour transitions of about 150ms, and none under reduced motion.

## Rules

- No gradients except the navy wash over the header picture. No cards with a coloured left border, no grids of equal cards, few boxes, one dominant element per section.
- No pill badges or fully rounded chips other than the outcome label.
- No emoji. Icons are inline SVG line drawings.
- Plain words in every label and message: say what a control does. No legal advice anywhere; labels describe what was wrong with a filing, never what a filer should do.
- Colour is never the only signal: chosen rows carry a tick, outcome labels carry a word, table cells print their number.
- Accessibility: a skip link to the main content, a visible 3px focus ring, 44px minimum targets, every input labelled, `aria-pressed` on choice rows, live regions for status, full keyboard use, WCAG AA contrast in both themes, and no sideways page scroll at 375px (wide tables scroll inside their own section).
