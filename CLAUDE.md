# sergeykudelin.com

Sergey Kudelin's site. The homepage is a tool, Find Your Customer: a visitor enters their company's website and gets 5 companies that already need what they sell, each with word-for-word quotes from real pages.

This repo is public and deploys to production on every push to `main`. Keep keys, codes and private notes out of it.

## How it works

Static files and one Python function on Vercel. No build step, no framework.

```
page (index.html + home.js)  ->  POST /api/find {"action": ...}  ->  database functions (Supabase)
```

A request becomes a row in a queue. A separate private service takes it from there, does the research and releases the result. This repo never does the research itself: it writes the request, reads the run's state and steps, and shows the result once it is released.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole page: markup and all CSS inline. One page, three views. |
| `home.js` | Pure helpers on top (tested with Node), then the code that drives the page. |
| `api/find.py` | The server. Only the actions listed in `ACTIONS` at the bottom can be called. |
| `vercel.json` | Rewrites, the Content-Security-Policy header, resume redirects. |
| `middleware.js` | Visit notices for known pages. Separate from the tool. |
| `chat.js` | Loads the chat widget. |
| `assets/fonts/` | Bricolage Grotesque (two woff2 files and the licence). |
| `tests/` | Page helpers, server actions, middleware. |

Not loaded by anything: `contact.js`, `grid.js`, `home-data.js`, `name-motion.css`, `name-motion.js`, `styles.css`. Most of `api/find.py` above `clean_domain` is an older search that no page calls.

## Addresses

- `/` and `/find`: the form.
- `/d/<run id>`: a run, and later its result. Survives a reload, can be shared.
- `/r/<run id>`: a result from the older search. Old links still open.
- `/?r=<code>` or `/#<code>`: fills in one company's website and hides the email field.

All of them serve `index.html` (see the rewrites in `vercel.json`).

## The page

`document.body.dataset.view` is `start`, `run` or `result`; `view()` in `home.js` switches them.

- **Form.** Heading, "Company website", "Work email", button "Find 5 companies", "Takes about 5 minutes."
- **Run.** The visitor's domain and logo as the heading. Stages Received, In line, Searching, Final check. A bar. One status line with "Copy link". Two counters. The steps, newest on top.
- **Question.** A run may ask one or two questions: large text, answers as buttons, "Send answers", "Skip".
- **Result.** "5 companies for <domain>". Per company: logo, name, site, confidence, headline, two sentences, "Proof" (two quotes, the rest behind "N more"), "Contact", "Opening line". Then "Next 20 companies".

Status lines are in `DEEP_LINES`, refusals in `requestError`, both in `home.js`.

## Server actions

| Action | Does |
|---|---|
| `deep_request` | Website + email in, run id out. |
| `deep_peek` | What a code points to. |
| `deep_start` | Starts a run for a code. |
| `deep_progress` | State, steps, questions; the companies once released. `logo: true` adds the visitor's logo. |
| `deep_answer` | The visitor's answers to a run's questions. |
| `lead` | "Next 20 companies": saves the email. |
| `saved` | An older result for `/r/<id>`. |

States the page can get: `queued`, `starting`, `ahead`, `running`, `checking`, `released`, `stopped`, `not_run`, `fallback`. `deepState()` in `home.js` maps each to a stage and a line.

Limits live in the database, not here: two requests per address in 24 hours, a cap on the queue and on the day.

## Design rules

These are the owner's rules. Follow them exactly.

- **Simplicity first.** Each thing on the page is named by what it does: a label, a button, a stage. Nothing else gets text.
- **No added copy.** No taglines, captions, explanations, examples or sample results. New words on the page need Sergey's OK.
- **One accent, on the action.** White ground, ink `#10202B`, yellow `#FFE14D` on the main button, the current stage and the bar. Nowhere else.
- **One typeface,** Bricolage Grotesque. Size and weight carry the order.
- **One left-aligned column** up to 1160px, 2px rules, radius 6. It must fit a 390px phone without sideways scroll.
- **The page says nothing false.** It shows only work that happened. The bar moves with real steps (`barPercent`), never on a timer. No staged states.
- **Nothing loads from other sites.** Fonts are local. Logos arrive from the server as `data:` addresses. The search provider's name does not appear on the page.
- **Everything shown is escaped.** Steps, questions, choices and every field of a result are text. Keep the tests that push markup through them.
- Motion is small: a spinner on the current stage, moving stripes on the bar, counters that pop, steps that slide in. `prefers-reduced-motion` turns it off.

## Commands

```bash
node --test tests/deep-page.test.mjs               # page helpers, 24 pass
node --test tests/visit-notifications.test.mjs     # middleware, 15 pass
uv run --no-project -q --with pytest --with anthropic==2.17.0 pytest tests -q -p no:cacheprovider   # server, 20 pass
git checkout -q api/__pycache__                    # pytest rewrites a tracked .pyc; put it back
```

Write the test first when a helper or an action changes. The pure helpers are exported as `globalThis.__deep` when `home.js` runs without a document.

## Before a push

1. All three test commands pass.
2. `home.js?v=` in `index.html` is bumped if `home.js` changed.
3. The page was looked at on a desktop and a phone width, in every state you touched.
4. Only the files you changed are staged.

After a push, check that the newest production deployment is your commit and is ready. A push alone does not prove it.

## Traps

- `index.html` loads `chat.js` with an integrity hash, and the CSP in `vercel.json` lists the same hash. Change `chat.js` and both must change.
- The CSP blocks any script, font or image from another site without an error on the page.
- `#run` is the id of the steps block; `.run` is the class of the "Send answers" button.
- `tests/`, `prototypes/` and this file are in `.vercelignore`, so they are not served.
- The limit message says "today" and "tomorrow"; the database counts a rolling 24 hours.
