# wee site

The landing page of [wee](https://github.com/thettteus/workflow-execution-engine). It is a static Next.js site: no server, no cookies, no tracking.

```sh
npm install
npm run dev       # http://localhost:4321
npm run check     # types, lint and tests, with Node 24
npm run build     # writes the site to out/, for any static host, and stops if a link lost its address
npm run preview   # serves out/ on the same port
```

Look at the built site too before you publish. Its stylesheets load in another order than in `npm run dev`, so what two of them set can come out differently.

The demo is the app itself in a frame, at `/app/index.html`. Vercel takes `index.html` out of addresses, so `vercel.json` puts this one back. On any host, open that address after you publish.

Link previews need the real address. Vercel says its own. On another host, set it when you build:

```sh
SITE_URL=https://example.com npm run build
```

## Where things are

| Path | What it holds |
| --- | --- |
| `app/page.tsx` | The order of the sections |
| `app/not-found.tsx` | The page for a wrong address. A static host shows it as `404.html` |
| `app/globals.css` | Colors (with the app's own names), type, buttons and step cards |
| `components/` | One component and one stylesheet for each section. `Window.module.css` is the window with the app, and `File.module.css` a file with its lines, which more than one section shows |
| `content/runs/` | What wee answered. Only the short `workflow.yaml` in `issue-triage.json` was written by hand |
| `content/demo.ts` | The four wee templates of the demo, and what its guide says of them |
| `content/jobs.ts` | Reads from the other runs what the cards under "Examples" and the chart of "A laptop is enough" show |
| `scripts/keep-run.mjs` | Makes a file for `content/runs/` out of a run that wee recorded |
| `content/attempts.ts` | The five things of "You decide how far it goes": the lines that say each one, what a step tried, and what wee answered |
| `content/draft.ts` | Reads what the assistant wrote, and when, from the recording in `public/app/`, for "Say it" |
| `lib/turns.ts` | What lets the examples go on by themselves while they are on screen, wait for who reads one, and start the count again on the one a visitor picks |
| `public/install.md` | What "Ask your agent" copies |
| `public/matt.webp` | The portrait on the card beside the questions |
| `lib/repository.ts` | The address of wee on GitHub. It must not be in a client component: a section made on the server gets no text from one |
| `content/picture.ts` | What the globe beside the headline is made of: the commits, and the steps and links of the four workflows in `content/workflows/` |
| `lib/theme.ts` | How dark the page is now, for what is drawn on a canvas |
| `lib/globe.ts`, `lib/signs.ts` | That globe: its places and its four runs as numbers, and its text, which WebGL draws |
| `content/workflows/` | The workflows behind those runs, with their sample files |
| `public/app/` | The real wee app, built to answer from recorded runs |
| `public/workflows/` | The same workflows, packed to download |
| `embed/` | The tools that make `public/app/` |

## What is real

Every answer, time and chart about a run comes from a file in `content/runs/`. They were recorded in wee with Qwen3 4B, on a laptop, on 24, 25 and 28 December 2026. The companies, people, code and numbers in the sample files are made up. The papers in `deep-research.json` are real.

The four workflows of the demo are templates of wee. In API Security Review the small model lets one of the three flaws pass, and the guide says so. The workflows under "Examples" and in the chart were written by hand for this page. wee does not come with them: the page says so, and has them to download.

"Say it, draw it or write it" is drawn for this site, with the words and the look of the app. Its workflow was drafted by Qwen3 4B from the sentence in the scene, and "Say it" plays that recording, four times faster. The file under "Write it" is the same workflow with less to read, written by hand: wee gives both the same hash, `00300bff…`. The terminal beside it is what wee printed for that file.

The demo at the top is the app itself, answering from its runs. The first run starts by itself and stops where a person decides. The other three only read, and end by themselves. It plays faster than it was, and the durations on its cards are the recorded ones.

In "You decide how far it goes", what wee says to each attempt is its own answer (`content/runs/attempts.txt`). The tests compare them.

## How it is laid out

Words stand on one line, `--side` from the edge of the window. A card goes past that line by `--out`, which is also how far it holds its own words in, so a title is never on the edge of the card under it. A box inside a card does the same with `--in`, and so does a button under a text. Give the outer box of a new section the class `out`.

## The two themes

The theme is one number, `--theme` in `app/globals.css`, from 0% (light) to 100% (dark). It takes half a second to change, and every color is mixed by it: write a new one as `color-mix(in srgb, <light>, <dark> var(--dark))`, and as `var(--words)` if it is the color of words. What has the class `flip` wears the other theme, as the demo and the AI steps do. The globe and the word in the footer read the number from `lib/theme.ts` in each frame.

## When something changes

**A workflow in `content/workflows/`.** Record a new run, replace its file in `content/runs/`, and pack the download again:

```sh
scripts/pack-workflow.sh <wee binary> content/workflows/*
```

**A template of the demo.** Record it again in the server that `embed/README.md` talks about, build the demo, and keep the run for the guide:

```sh
node scripts/keep-run.mjs <workspace folder> <run id> 'Qwen3 4B, 4-bit' > content/runs/<template>.json
```

**The wee app.** Build `public/app/` again. See [embed/README.md](embed/README.md). If the app's words changed, change them in `components/Ways.tsx` too.

**The recording of the assistant.** `npm run check` compares it with the words of the page. Restart `npm run dev`, which reads it once.

**The top of the page.** `public/preview.png`, the picture that a shared link shows, is a 1200 × 630 screenshot of it. Take a new one.

**The install steps.** They are in `components/Get.tsx` and in `public/install.md`. Give the second one to an agent in an empty folder, and read where it had to guess.

**What the questions say of others.** "Why not n8n?" was written from n8n's own README and docs, read on 26 December 2026. Read them again before you publish. It says where n8n is ahead, and never that n8n lacks something.

**What wee does not protect from.** The answer in `components/Questions.tsx` follows wee's `docs/threat-model.md`. Change both when a command that wee runs is isolated, or when wee has a login.

**There is something to download.** The page says nothing of an app for Mac or Linux until there is one. Then it gets a row in `components/Get.tsx` and a card under Done in `components/Next.tsx`.

**A feature moves on.** Move its card to the next lane in `components/Next.tsx`: Backlog, In progress, Done. The mark and the count follow. The key on a card is the one of the wee roadmap. "Approve a step once" is in progress until its decision in wee, ADR 0027, is accepted. "Train a small model" is in the backlog until that work starts.

## Before it goes live

wee's `main` has what the page describes since 25 December 2026 (`44a28ff`), and whoever follows the install steps gets it. The demo in `public/app/` was built hours before that merge. A build from `main` was tried on 26 December: the whole walk passes, and the words of `components/Ways.tsx` are still the app's. It was not put here because of one defect in wee, a label ("small") that goes past the edge of the AI steps. Build it again when that is fixed, and look at the AI steps first.
