# sergeykudelin.com

Sergey Kudelin's site: one About Me page. This repo is public and deploys to production on every push to `main`. Keep keys, codes and private notes out of it.

Until December 14, 2026 the homepage was a research tool, Find Your Customer. Its files are in the git history; the last commit that has them is `8a7b4e5`.

## Files

| File | What it is |
|---|---|
| `index.html` | The homepage: the About Me page, markup and CSS inline. |
| `fredrin/index.html` | The same page with one more section, written for Fredrin. Not indexed. |
| `middleware.js` | Sends Sergey a Telegram notice when someone opens one of the two pages. |
| `vercel.json` | Security headers, and redirects that send old addresses (the resume, the tool's links) to `/`. |
| `assets/` | Icons, and Bricolage Grotesque with its licence. |
| `tests/` | Tests for `middleware.js`. |

No build step, no framework, no scripts on the pages.

## Rules

- New or changed words on the pages need Sergey's OK.
- The two pages share their CSS. A change to one goes into the other.
- The Content-Security-Policy in `vercel.json` allows inline styles, and fonts and images from this site, and nothing else. Anything loaded from another site is blocked without an error on the page.
- Asset paths start with `/`, so they also load under `/fredrin`.
- White ground, ink `#10202B`, grey `#4A5A65` for roles and dates, yellow `#FFE14D` only on the email button. One typeface; size and weight carry the order. One left-aligned column, 680px at most. It must fit a 320px phone without sideways scroll, and keyboard focus stays visible.
- A new page gets its address in `PAGE_PATHS` in `middleware.js`, or its visits go unreported.

## Commands

```bash
node --test tests/visit-notifications.test.mjs   # 15 pass
```

## Before a push

1. The tests pass.
2. Both pages were looked at on a desktop and a phone width.
3. Only the files you changed are staged.

After a push, check that the newest production deployment is your commit and is ready. A push alone does not prove it.
