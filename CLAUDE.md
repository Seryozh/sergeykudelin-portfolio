# sergeykudelin.com

Sergey Kudelin's site: one About Me page. This repo is public and deploys to production on every push to `main`. Keep keys, codes and private notes out of it.

Until December 14, 2026 the homepage was a research tool, Find Your Customer. Its files are in the git history; the last commit that has them is `8a7b4e5`.

## Files

| File | What it is |
|---|---|
| `index.html` | The homepage: the About Me page, markup and CSS inline. Redesigned from the look Ploy drafted for him and published December 17, 2026 as his version 1; he means to improve it later. |
| `fredrin/index.html` | The old About page with one more section, written for Fredrin. Not indexed. It keeps the old white look. |
| `flick/` | The PDF he sends to Flick (ten creators), served at `/flick`. Not indexed. |
| `vercel.json` | Security headers, and redirects that send old addresses (the resume, the tool's links) to `/`. |
| `assets/` | Icons, the share picture `og.jpg` (1200×630, preserved for old links, current card is og-applied-ai.jpg), and the fonts with their licences: Newsreader, Caveat, Bricolage Grotesque. |
| `assets/img/` | Pictures on the homepage. `us-map.svg` is the real Fyxed CRM: one dot per firm (3,452 placed by city with the Census 2023 places file; firms whose city did not match are left out). `futureclinic-page.jpg` is a real doctor page from the doctor-preview-pages repo with the doctor's name, handle and photo blurred; keep it blurred. `futureclinic-creators.jpg` (and its corner, `futureclinic-creators-card.jpg`, for the hero) is the Creators profile step, redrawn for this page in the tool's own colors on Dec 17, because the only running copy is the login-walled prototype he calls ugly. Every number, tone word, phrase and topic on it is the real output saved in his FutureClinicCreators repo (`public/data/usama-profile.json`, a dermatologist's profile from 29 videos); the name and photo are blurred, and the text under the blur is a made-up name. Its source is not in this repo. `yt-<video id>.jpg` are thumbnails of his four most-viewed videos. `linkedin-banner.jpg` and `sergey.jpg` are his LinkedIn banner and photo, for the profile card at the bottom. |
| `assets/data/firms.json` | The map's firms: `[x, y, name, "City, ST"]` in the SVG's coordinates. On Dec 19 Sergey approved appending a public website hostname and an optional local screenshot path. Keep emails, contacts and other CRM fields private. |
| `assets/map.js` | Hover a dot to preview a website, click or tap to pin. Keep all dots the same size. 31 images in assets/previews load as the map approaches. Other previews use Thum.io on demand with a seven-day browser cache. Keep the gray space and spinner until the image loads. When idle, a random firm lights up every 2.6 s. It stays still for people who turn off motion and only runs while the map is on screen. |

No build step, no framework. The homepage runs `/assets/map.js` for the map and `/assets/examples.js` for the image viewer; otherwise the only script on the pages is Vercel Web Analytics (`/_vercel/insights/script.js`): visitors, pages, referrers, countries and devices, without cookies. It is switched on in the Vercel project's Analytics tab; read the numbers there.

Until December 14, 2026 `middleware.js` sent Sergey a Telegram notice for each visit. He had it removed; it is in the git history.

## Rules

- New or changed words on the pages need Sergey's OK.
- Since December 17, 2026 the two pages no longer share their CSS: the homepage has the new look, `fredrin/` the old one.
- The Content-Security-Policy in `vercel.json` allows inline styles, and scripts, fonts, images and requests from this site, and nothing else. The map also allows connections to https://image.thum.io and blob images.
- Asset paths start with `/`, so they also load under `/fredrin`.
- Homepage look: paper `#F7F3EA`, ink `#1C1A17`, grey `#5E574D` for roles and dates, yellow `#FFE14D` only on the email buttons. Newsreader for text and headings, Bricolage Grotesque for small labels, links and buttons, Caveat only for the handwritten notes. No highlighter marks, no sticky notes. The hero has no photo of him (his call, Dec 17: a face goes in the LinkedIn card at the bottom). Its three notes and arrows tell one story in order (the channel, FutureClinic, Fyxed), each arrow pointing at its own card that links to its section. Text takes more room than pictures. It must fit a 320px phone without sideways scroll, keyboard focus stays visible, and the arrows and the map stay still for people who turn off motion.
- `fredrin/` look: white ground, ink `#10202B`, grey `#4A5A65`, one typeface, one left-aligned column of 680px at most.
- Each page carries `<script defer src="/_vercel/insights/script.js"></script>` before `</head>`, or its visits are not counted.

## Before a push

1. The pages you changed were looked at on a desktop and a phone width.
2. Only the files you changed are staged.

After a push, check that the newest production deployment is your commit and is ready. A push alone does not prove it.
