# sergeykudelin.com

Sergey Kudelin's site: one About Me page. This repo is public and deploys to production on every push to `main`. Keep keys, codes and private notes out of it.

Until December 14, 2026 the homepage was a research tool, Find Your Customer. Its files are in the git history; the last commit that has them is `8a7b4e5`.

## Files

| File | What it is |
|---|---|
| `index.html` | The homepage: the About Me page, markup and CSS inline. Redesigned December 17, 2026 from the look Ploy drafted for him. |
| `fredrin/index.html` | The old About page with one more section, written for Fredrin. Not indexed. It keeps the old white look. |
| `flick/` | The PDF he sends to Flick (ten creators), served at `/flick`. Not indexed. |
| `vercel.json` | Security headers, and redirects that send old addresses (the resume, the tool's links) to `/`. |
| `assets/` | Icons, the share picture `og.jpg` (1200×630, what LinkedIn and X show for a link), and the fonts with their licences: Newsreader, Caveat, Bricolage Grotesque. |
| `assets/img/` | Pictures on the homepage. `us-map.svg` is decoration, by Sergey's call: 250 dots, one for about ten firms, placed by an estimate of where property managers sit by metro area. It is not the real CRM data. `miami.jpg` was made by AI in Ploy; swap it for a real photo when he has one. |

No build step, no framework. The only script on the pages is Vercel Web Analytics (`/_vercel/insights/script.js`): visitors, pages, referrers, countries and devices, without cookies. It is switched on in the Vercel project's Analytics tab; read the numbers there.

Until December 14, 2026 `middleware.js` sent Sergey a Telegram notice for each visit. He had it removed; it is in the git history.

## Rules

- New or changed words on the pages need Sergey's OK.
- Since December 17, 2026 the two pages no longer share their CSS: the homepage has the new look, `fredrin/` the old one.
- The Content-Security-Policy in `vercel.json` allows inline styles, and scripts, fonts, images and requests from this site, and nothing else. Anything loaded from another site is blocked without an error on the page.
- Asset paths start with `/`, so they also load under `/fredrin`.
- Homepage look: paper `#F7F3EA`, ink `#1C1A17`, grey `#5E574D` for roles and dates, yellow `#FFE14D` only on the email buttons. Newsreader for text and headings, Bricolage Grotesque for small labels, links and buttons, Caveat only for the handwritten notes. No highlighter marks, no sticky notes. The hero's three notes and arrows tell one story in order (that's me, the channel, what I do now); each arrow points at its own picture. It must fit a 320px phone without sideways scroll, keyboard focus stays visible, and the arrows stay still for people who turn off motion.
- `fredrin/` look: white ground, ink `#10202B`, grey `#4A5A65`, one typeface, one left-aligned column of 680px at most.
- Each page carries `<script defer src="/_vercel/insights/script.js"></script>` before `</head>`, or its visits are not counted.

## Before a push

1. The pages you changed were looked at on a desktop and a phone width.
2. Only the files you changed are staged.

After a push, check that the newest production deployment is your commit and is ready. A push alone does not prove it.
