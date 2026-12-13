# The Singularity Daily

**The last 24 hours in superintelligence, in three minutes, every day** — with every story checked against the forecasts in
[*The Hitchhiker's Guide to the Singularity*](https://peterxing.com/#/guide), which lives on the same site.

**Watch:** [peterxing.com](https://peterxing.com) · [RSS](https://peterxing.github.io/singularity-daily/daily/feed.xml) · [the weekly by RSS](https://peterxing.github.io/singularity-daily/daily/weekly.xml) · [every episode as a release](https://github.com/peterxing/singularity-daily/releases)

The show's address is **peterxing.com**. This repository's GitHub Pages site
(peterxing.github.io/singularity-daily) hosts the files that peterxing.com serves; people who open it directly are
forwarded to peterxing.com (add `?stay` to the URL to view the copy itself).

## What's on the site

- **Countdown to the singularity** — at the very top, a clock ticking down to the start (midnight, Sydney time) of the
  best-guess month of the Guide's forecast that superintelligence emerges (today May 2028, window January–September
  2028, at the Guide's odds), with a link to that forecast and its test. It finds the forecast by its wording
  ("superintelligence emerges" or "arrives") in `daily/data/predictions.json`, so it moves whenever Peter revises the
  forecast. During that month it says the month is here; once the month has passed it shows the forecast's verdict.
- **Start here** — one line on what the site is, then three ways in side by side: watch today's episode, start the book, and
  see whether the Guide is holding up; under them, a card for the book on Kindle, a card for the game (`/play`, below), a
  line on Problems solved (`#/solved`, below, with its live tally), a line inviting readers to support the show (`/support`)
  and one to book Peter to speak (`/speaking`), all also linked from the footer.
- **Today** — the newest episode, its TL;DR, a clickable transcript, and the forecasts the day's news moved.
- **The stories** — every story in the episode, grouped by the show's chapters, with its source and a plain-language note on
  each forecast it touches.
- **The week in the forecasts** (`#/weekly`) — every Friday, the three developments from the week's episodes that changed
  the outlook for a forecast, and one practical implication. It has its own feed, `daily/weekly.xml`.
- **What it got right or wrong** (`#/scorecard`) — every forecast whose best-guess month has passed, judged against a test
  written before it fell due: **right**, **partly right**, **wrong**, or **not settled yet** while its window is open, with
  what happened and the sources (a forecast that has plainly come true before its month is judged **right** early); the
  forecasts falling due next with their tests; and **what changed in the forecasts**, a dated log of every revision to the
  Guide's odds, dates and wording with Peter's reasons.
- **Predictions vs reality** (`#/forecasts`) — the Guide's live forecasts year by year (`#/forecasts/2027`; a forecast whose
  best guess the Guide has moved to another year keeps its id and shows in that year) and the horizons beyond the timeline
  (`#/forecasts/beyond`), each with a conditional best-guess date (since 22 November 2026: when it could arrive if aligned
  superintelligence and its prerequisites arrive first). Each forecast shows its best-guess month and the Guide's ± band, its
  odds and their history, the test it will be judged against, why the Guide expects it then, and every story that is
  **evidence for** it, an **early sign**, or **evidence against** it. Filters by domain and signal, a "moving now" view, and
  "latest news" and "most news" orderings.
- **Benchmarks** (`#/benchmarks`, one model's row at `#/benchmarks/<model id>`; since 28 November 2026, Peter's request) —
  after Predictions vs reality and the members' block: the frontier models on the tests that matter most. First the state
  of the art on each benchmark (its leader and, for Epoch AI's long-running benchmarks, its climb since 2024 and the best a
  year ago), then a sortable table of 10–16 frontier models with each one's best score on every benchmark (across its
  reasoning-effort settings), its parameters (the lab's own figure, else the
  [LifeArchitect.ai Models Table](https://lifearchitect.ai/models-table/)'s, "est." where it's an estimate), context window,
  price and a link to its system card or model card. Scores come from [Artificial Analysis](https://artificialanalysis.ai/)
  (its Intelligence Index, HLE-Diamond, Terminal-Bench 4.1, FrontierCode 2.0, GDPval-AA) and
  [Epoch AI](https://epoch.ai/benchmarks) (the Epoch Capabilities Index, GPQA Diamond, ARC-AGI-2, SimpleQA Verified,
  FrontierMath Tiers 1–3 and 4, FrontierSWE; data under CC BY 4.0), refreshed every day by the site sync. The board keeps
  up with each lab's latest releases (since 12 December 2026): a new model joins as soon as Artificial Analysis scores it,
  and an older one comes off when its lab supersedes, deprecates or withdraws it, but never while it still has the best
  score among the board's models on any benchmark. A score its source stops publishing stays too (since 12 December 2026,
  Peter's request: "make sure older models like gpt-6.2 astra retain their previous benchmark scores like AA Index"):
  Artificial Analysis takes deprecated models off its leaderboard (GPT-6.2 Astra on 11 December 2026), so the board shows
  the last score it published, marked "as of" that date, and a model it no longer lists keeps the context window and price
  it last listed (`benchmarks.py` keeps them in a ledger in `benchmarks.sources.json`).
- **Problems solved** (`#/solved`, one list at `#/solved/<millennium|hilbert|smale|landau|erdos|strings2000>`, AI's
  discoveries at `#/solved/ai`, Light Geometry at `#/solved/light`; since 13 December 2026, Peter's request: "embed this Light
  Geometry solution ... as an example of the direction we're heading towards solving all maths and physics. also include all
  the maths, physics and other science problems solved to date out of all problems, and include this in the daily automation")
  — after Benchmarks: the great open problems of mathematics and physics and how many are solved. First the tally across six
  famous lists (the Millennium Prize Problems, Hilbert's 23, Smale's 18, Landau's 4, the Erdős problems and the ten problems
  physics set itself at Strings 2000), how many Millennium problems have AI-made proofs being checked, and how many
  mathematical discoveries AI has made since July 2026; then Light Geometry (below), loaded in place only when a reader asks
  for it; then each list with every problem's status (solved, claimed and being checked, partly solved, open or too vague to
  settle, as its keeper or the consensus Wikipedia records), who solved it, when, and the source; AI's discoveries month by
  month with the latest ten and whether others have checked them; how many open problems Wikipedia's lists name in each
  science, with the latest solved; and the Guide's forecast and the tracked prediction they bear on. The production
  project's `problems.json` is the board (the lists and each problem's status, with a note and source for every claim);
  `engine/build/problems.py refresh` pulls the rest each day (no count is typed in) from Wikipedia (the Millennium Prize page,
  Hilbert's and Smale's tables, the lists of unsolved problems and of AI's mathematical discoveries) and the
  [Erdős problems database](https://github.com/teorth/erdosproblems), and flags any problem whose status Wikipedia changes
  for the site sync to check. erdosproblems.com stopped showing statuses and solved counts in October 2026 so its problems
  read as questions rather than a scoreboard; the section reports the database's counts with that context and credits no one
  with a solution.
- **The Guide** — *The Hitchhiker's Guide to the Singularity* on the same page (`#/guide`): its chapters, read in place
  (`#/guide/chapter-N`), and the author. The chapters and author notes are read live from the Guide's published page and
  data on the same origin (`/guide` and `/author.json`), so they never go stale. The site no longer links to the legacy
  `/guide` page, but it is still the source of the chapter text, so it has to stay deployed. Elsewhere (the Pages copy)
  the section points readers to peterxing.com. The book is also sold on Kindle
  ([amazon.com.au/dp/B0HRRCXLRY](https://www.amazon.com.au/dp/B0HRRCXLRY)): the Start here card, the section's intro, the
  end of every chapter in the reader, the author note, About the show and the footer link to it.
- **Every episode** — the archive. The page checks for a new episode, verdict or revision every ten minutes while it's open.
- **The Transhuman Daily** (`#/transhuman`, one episode at `#/transhuman/<date>`, one story at `#/transhuman/<date>/<story>`) —
  a third daily show from the same pipeline, made with Transhumanism Australia, after About the show: the last 24 hours in
  super longevity, super wellbeing, super intelligence and frontier tech in three minutes, with every story's pillar, how strong
  its evidence is ("in mice", "Phase 3 trial", "approved") and its sources, the episode's transcript, and every episode. Its
  stories are mapped to the Guide's forecasts by the same rules as the Singularity Daily's, so they show on the story cards
  and in **Predictions vs reality**, the verdicts and "moving now", labelled as the Transhuman Daily's. Its share link,
  **peterxing.com/daily/transhuman** (`daily/transhuman.html`), carries the show's own preview card and opens the section.
  (The same episodes also go on transhuman.com.au/daily.)
- **Microsoft for Education Daily** (`#/education`, one episode at `#/education/<date>`) — a second daily show from the same
  pipeline, at the very end of the page after About the show: the latest Microsoft updates for schools, universities and
  TAFEs in three minutes, with every update's audience ("For teachers", "For school IT"), its status (out now, rolling out,
  preview, coming) and its sources, the episode's transcript, and every episode. Its share link,
  **peterxing.com/daily/education** (`daily/education.html`, which GitHub Pages serves for that address with no redirect),
  carries the show's own preview card and opens the section. Episodes before 2 November 2026 aired as The Microsoft Daily.

A link to any section (`#/education`, `#/scorecard`, `#/episodes` …) lands on it at once, or scrolls there from elsewhere on
the page, and then holds it in place for a few seconds while the page above it fills in (the Guide's chapters load as they
come near), until the reader scrolls, taps or presses a key.

Every forecast also has a **share link** of its own, **peterxing.com/daily/forecast/&lt;id&gt;** (`daily/forecast/<id>.html`,
since 28 November 2026): a page carrying that forecast's own preview card for X, LinkedIn and Facebook, an image of the
forecast (`daily/forecast/<id>.png`, 1200×630: its words, best-guess month, window and odds, or a horizon's conditional ones,
its domain and, once it's due, its verdict), which then opens the forecast on peterxing.com (`#/forecasts/<id>`; a due one
opens on its verdict; add `?stay` to see the page itself). The shows' posts link these in their comments, one comment per
forecast the day's stories touched, so each link shows its forecast's card. Crawlers don't run scripts, so they stay on the
card; the page has no meta refresh, which Facebook's crawler would follow to the home page's card instead.

**The game** (since 12 December 2026, Peter's request: "embed this game into the website and use it for promoting
peterxing.com") is at **peterxing.com/play** (`play.html`): *Singularity: Navigate the Future*, Peter's 3D game of the
possible futures of AI, which The Singularity Daily presents. The game itself runs from
peterxing-singularity.peterxing.chatgpt.site and is framed here, filling the first screen (its own full-screen button works,
since the frame allows it), so it updates whenever Peter updates it there. Because he keeps changing it, the site's own words
about it stay general ("the possible futures of AI"), and the page quotes the game's own words (its premise and tagline,
"In the game's own words") from `daily/data/game.json`, which `publish.py` writes on every rebuild from the production
project's daily game check (`engine/build/game.py check`; since 12 December 2026, Peter's request: "check the descriptions for
the game daily to ensure it's up to date and include this in the daily automation for the promo video"). The show's morning
automation runs that check: it also reports what changed in the game since the day before, any claim of the site's that the
game now contradicts, and whether the game's own copies of the forecasts and the path map are behind the site's, and from 13
December 2026 the show's end card promotes the game on alternate days (its name, tagline and key art, with a QR code to
peterxing.com/play). Under the game, a strip and a section send players to the real forecasts behind it (Which path are we on?,
Predictions vs reality, the scorecard and today's episode), then buttons to share peterxing.com/play on X, LinkedIn and
Facebook, or through the device's share sheet (or copy the link; `daily/play/play.js`, which also fills in the game's words).
Its share card is `daily/play/og.jpg`, drawn from the game's own key art, which is also `daily/play/key.webp`, the background
of the game's card in Start here. The home page links it from the tabs ("Play"), Start here, under the paths in Which path are
we on? and the footer. If chatgpt.site ever refuses to be framed, the page's fine print links to the game directly.

**Light Geometry** (since 13 December 2026, the same request as Problems solved) is at **peterxing.com/light-geometry**
(`light-geometry.html`): an interactive periodic table of Hopf fields, with the Standard Model and experiments on quantum
gravity, dark matter and dark energy, from light-geometry.peterxing.chatgpt.site, framed full screen like the game
(`?view=particles|gravity|matter|energy` opens one of its sections). It models an anonymous November 2026 preprint on Zenodo
("The Intrinsic Geometry of Electromagnetism is the Poincaré Homology Sphere") whose physics is unverified, and the site says
so wherever it appears: it's shown as an example of where maths and physics are heading, not as a solved problem. The page
quotes the app's own description, names the preprint (title, date, licence, and any newer version) and shows the Solved
section's numbers, all from `daily/data/problems.json` (`daily/light/light.js`), with buttons to share it. Its share card is
`daily/light/og.jpg` and the section's poster `daily/light/poster.webp`, both from screenshots of the app. The daily refresh
also checks the app still allows framing; if it ever stops, the page and the section link to it directly.

It tracks the news, not the odds: the Guide's probabilities are Peter's own and change only when he revises them. A story
that is "evidence for" a forecast shows part of its claim happening; only the test, once the forecast is due, says whether
it came true.

## How it's published

Each morning (Sydney time) the show's production pipeline renders the episode, then `engine/build/publish.py` in the
production project:

1. web-encodes the video (1080p H.264, about 65–70 MB) and uploads it as the release `ep-YYYY-MM-DD`;
2. writes the episode (`daily/data/episodes/<date>.json`), cover, thumbnail and captions (`daily/media/<date>/`);
3. regenerates `daily/data/index.json`, the forecast snapshot (`daily/data/predictions.json`, fetched from the Guide's live
   `predictions.json`), the tracker (`daily/data/tracker.json`), the revision log,    the scorecard, the weekly digest, the
   leading forecasters' predictions and the path map (`daily/data/forecasters.json`, `daily/data/paths.json`), every
   forecast's share page and card (`daily/forecast/`, drawn by `engine/build/sharepages.py` with the site's own fonts, and
   redrawn only when a forecast's words, date, odds or verdict change) and the feeds (`daily/feed.xml`, `daily/weekly.xml`);
4. commits and pushes; [`.github/workflows/pages.yml`](.github/workflows/pages.yml) then builds GitHub Pages with
   [`tools/assemble_pages.py`](tools/assemble_pages.py), which also writes `daily/build.json` (the commit the site was built
   from). If GitHub Pages never starts the deploy, the workflow redeploys it from a fresh commit: an empty one on the
   `pages-redeploy` branch, whose run builds main's newest commit (up to twice; main is left alone). It had left one
   commit's deploy stuck twice on 12 December 2026, while the next commit deployed in seconds. Starting the workflow by hand
   with "drill" rehearses that recovery.

The tests and verdicts live in the production project's `scorecard.json`, and the weekly digests in its `weekly/` folder;
`publish.py` checks both against the forecasts and the published episodes before they reach the site. The show's mapping
rules (in `publish.py`'s docstring) say when a story counts as evidence for a forecast: only when it shows the forecast's
own claim happening, at its threshold and scope. A voluntary, single-company or single-country step toward something the
forecast says becomes standard is an early sign, not evidence for it.

Leading forecasters' dated predictions on the same subjects (since 23 Nov 2026, Peter's request: Elon Musk first, then
the AI 2027 team one by one, Ray Kurzweil, Dario Amodei, Jakub Pachocki, Noam Brown, Eliezer Yudkowsky, Sam Altman, Demis
Hassabis, Shane Legg, Geoffrey Hinton, Yann LeCun and Leopold Aschenbrenner) live in the production project's
`forecasters.json`, checked by `engine/build/forecasters.py` (their words verbatim from a page that carries them, the date
they gave, any probability they put on it, a test written when each is added). They sit in Predictions vs reality in the
year each gave (the "Whose" filter, `#/forecasters`, `#/people/<id>`, `#/predictions/<id>`; `#/musk` still works), each
Guide forecast lists the ones that compare with it, and once their date has passed they are judged under What it got right
or wrong. `paths.json` maps "Which path are we on?" (`#/paths`): four questions that decide the future, where each
forecaster and the Guide stand on them (with the source for each position), today's evidence reading of each question, and
eight named paths weighed by the forecasters' odds and then by the evidence; the method is in `forecasters.py`. The
Guide's own month-by-month timeline reads the same files at peterxing.com/daily/data/.

Prediction markets (since 6 Dec 2026, Peter's request: "Include metaculus, kalshi and polymarket in the forecast sources,
connect via mcp, and include updates in the daily automation") sit on the same timeline in amber, in the month each
question resolves: Kalshi and Polymarket markets and Metaculus questions that test a Guide forecast or a tracked
forecaster's prediction, each with a note on how its question differs (the "Whose" filter, `#/markets`,
`#/markets/<kalshi|polymarket|metaculus>`, one question at `#/markets/<id>`), and each forecast's and prediction's card
lists the ones that test it. The production project's `markets.json` is the board; `engine/build/markets.py refresh` pulls
every question's odds and history from the platforms' public APIs each day (no number is typed in), and Scout reaches the
same platforms over MCP (Kalshi's hosted connector and a read-only server for Polymarket and Metaculus) to find new ones.
Metaculus shares its Community Prediction through its API only on some questions; elsewhere the site offers Metaculus's
own embed of the question, loaded from metaculus.com only when a reader asks for it.

Videos stay out of git. GitHub serves release assets as downloads (`application/octet-stream`), which Safari on iPhone
won't play inline, so the newest seven episodes' videos are copied into the Pages site, where they're served as `video/mp4`.
Older episodes stream from their release (or download).

peterxing.com is served by the [`post-agi-planning`](https://github.com/peterxing/post-agi-planning) Vercel project. Its
Routing Middleware (`middleware.ts`) serves this site at the bare domain, and `vercel.json` proxies `/daily` (an alias),
`/daily/*`, `/support`, `/speaking`, `/play` and `/light-geometry` here. `/support` is `support.html`, the supporter page (US$5 a month or a tip,
through Stripe Payment Links in Transhumanism Australia's account), written by `engine/build/support.js page` in the
production project. `/speaking` is `speaking.html`, Peter's speaking page (keynotes, the AI futures briefing and
workshops), written by hand here with its photos and share card in `daily/speaking/`; the briefing's deposit button is the
Payment Link that `engine/build/support.js speaking` makes in the same Stripe account. `/play` is `play.html`, the game
(above), and `/light-geometry` is `light-geometry.html` (above). Start here and the footer link to them;
`assemble_pages.py` publishes only the root files it lists, so a new root page needs adding there too. Links made for the
Guide's old homepage are handled by `daily/route.js`, which opens the same place on this page: `/#chapter-3` the chapter,
`/#event-2027-1` the forecast (in What it got right or wrong once it's due), `/#year-2030` that year of Predictions vs
reality, `/#post-superintelligence` the horizons, `/?fd=economic` Predictions vs reality.

A second daily automation ("Singularity Daily — site sync", early afternoon Sydney time) is the safety net: it publishes
any rendered episode the show's own run didn't, writes the verdict for any forecast that has just fallen due (and the
Friday digest), refreshes the forecast snapshot from the Guide and records any revision (`publish.py sync`), and checks
that peterxing.com serves the newest commit: `sync` waits for GitHub Pages to deploy it (reading `daily/build.json`),
including any redeploy, and says why not if it doesn't.

The Microsoft for Education Daily section is published by its own production project (`engine/build/publish.py` in
Microsoft-Daily), which touches only `daily/edu/`: it uploads the web-encoded video as the release `edu-ep-YYYY-MM-DD`
(never marked Latest), writes `daily/edu/data/episodes/<date>.json`, the cover, thumbnail and captions
(`daily/edu/media/<date>/`), regenerates `daily/edu/data/index.json` and `daily/edu/feed.xml`, and pushes. The newest three
of its videos are copied into the Pages site too (`assemble_pages.py` reads both indexes and keeps the total under 900 MB).
`daily/education.html` is the share link's page (peterxing.com/daily/education; `daily/edu/index.html` is an alias): the
show's own preview card, then the section. Keep it a file, not a folder: Vercel strips trailing slashes, and a folder would
bounce readers through GitHub Pages' own address.

The Transhuman Daily section is published by its own production project (`engine/build/pxpublish.py` in Transhuman-Daily),
which touches only `daily/th/`: it uploads the web-encoded video as the release `th-ep-YYYY-MM-DD` (never marked Latest),
writes `daily/th/data/episodes/<date>.json`, the cover, thumbnail and captions (`daily/th/media/<date>/`), regenerates
`daily/th/data/index.json`, `daily/th/data/links.json` (every forecast link, newest first) and `daily/th/feed.xml`, and
pushes. `daily/app.js` folds `links.json` into the tracker in the browser, resolving each link by the forecast's key and then
its id, so the Singularity Daily's own `tracker.json` stays its own. The newest three of its videos are copied into the Pages
site too. `daily/transhuman.html` is its share link's page (`daily/th/index.html` is an alias).

Members' predictions and timeline sponsors (`daily/members.js`, `#/members`) come from a separate members API, the Vercel
project `peterxing-members` (https://peterxing-members.vercel.app/api/members; source in `C:\Users\peterxing\code\peterxing-members`).
Members of Transhumanism Australia (its A$5-a-month Stripe Payment Link) sign in with a one-time link sent to the email on their
membership, which the API checks with Stripe on every sign-in and post, and add their own dated predictions; once an admin
approves one it shows on this timeline in green (`#/members/p/<id>`), under the member's chosen name, with "Transhumanism
Australia members" in the Whose filter. Admins can also edit or delete any member's prediction at `#/members/admin`; an edited
one says so on its card, and a member whose prediction is already up is emailed how it now reads. Members can also ask The
Singularity Daily or The Transhuman Daily to cover a topic (`#/members/topics`; a line under each show's stories links
there): once an admin approves it, it joins the list everyone sees in the members' section, each show's daily automation
reads the list (`engine\build\topics.py list` in its project) and covers a topic only when there's real, verified news on it,
then marks it covered once its story is on this site (`topics.py covered`, with the shows' key), which moves it to "Recently
covered" with the story's link and emails the member. Timeline sponsors (a
higher Stripe tier the admin page creates) upload a logo, which shows in the strip at the top of Predictions vs reality once
approved and comes down if their subscription lapses. Nothing shows until the API reports `live` (its Stripe key, email
sender and admins set); the index's Content-Security-Policy allows the API's origin for `connect-src` and `img-src`.
Members' predictions are theirs, not the Guide's, and aren't judged.

## Data

| File | What it holds |
| --- | --- |
| `daily/data/index.json` | every episode (newest first): hook, counts, cover, video location; `data` fingerprints the forecast files |
| `daily/data/episodes/<date>.json` | one episode: stories (title, summary, chapter, badge, date, sources, forecast links), transcript, ticker, notes, X post |
| `daily/data/predictions.json` | the Guide's forecasts, flattened: `id` (`YYYY-n` or `horizon-…`, as in the Guide's `#event-` links), `key` (hash of the wording), best-guess month `m`, band `band` and window `win`, why then (`why`), probability, domain, the latest revision note (`rev`); horizons with their dependencies and signs; `years` holds the Guide's note on each year |
| `daily/data/tracker.json` | per forecast: counts by signal and every linked story, newest first |
| `daily/data/scorecard.json` | every forecast's test; every due forecast with its verdict, finding and sources; the forecasts falling due next |
| `daily/data/revisions.json` | the dated log of revisions to the forecasts (odds, month, wording, added, retired) and the Guide's latest reassessment note |
| `daily/data/weekly.json` | every Friday digest, newest first |
| `daily/data/forecasters.json` | the tracked people (name, role, group) and their predictions: who, claim, their words, when and where they said it, the source, the date they gave (`by`, and `until` when they gave an outer limit), any probability they put on it, the Guide forecast it compares with, its test, its state (`live` or `due`) and, once due, its verdict, finding and sources |
| `daily/data/paths.json` | "Which path are we on?": the four dimensions with each state's forecasters' odds and evidence-weighted odds, the voices on each state and today's reading with its sources; the eight paths with their shares, matched readings, holders and signposts; every voice's positions with their basis; the method; a daily history |
| `daily/data/benchmarks.json` | the Benchmarks section: each benchmark (name, group, what it measures, source, its state of the art with model and date, the best a year ago and its history where long-running) and each frontier model on the board (lab, release date, open weights, context window, price, parameters with where they come from, system card, and its best score on each benchmark with the reasoning-effort setting), from the production project's `benchmarks.json` and what `engine/build/benchmarks.py refresh` pulled |
| `daily/data/markets.json` | the prediction markets: each platform (what it is), and each question on the board (platform, its own words and outcome, link, topic, the Guide forecast or predictions it tests and how it differs, status and result, close date, the month it sits in, its odds now with 7- and 30-day moves and 120 days of history, bid and ask and volume or Metaculus forecasters, the Community Prediction where Metaculus's API shares it, its embed link, and an excerpt of its rules), from the production project's `markets.json` and what `engine/build/markets.py refresh` pulled |
| `daily/data/game.json` | the game's own words (name, subtitle, premise, tagline and description), as the production project's daily `engine/build/game.py check` last read them from the game, with when they last changed; peterxing.com/play quotes them |
| `daily/data/problems.json` | Problems solved: the totals; each famous list (what it is, who set it and when, its keeper, its tally, and each problem's status, who and when, whether AI took part, a note and its source; for the Erdős problems the database's counts); each science's open and solved problems as Wikipedia's lists name them, with the latest solved; AI's mathematical discoveries month by month and the latest ten (date, topic, field, people, model, review status, Lean, source); Light Geometry (the site's words about it, the app's own words, its sections, whether it can be framed, and its preprint); and the Guide forecast and prediction the section links, from the production project's `problems.json` and what `engine/build/problems.py refresh` pulled |
| `daily/edu/data/index.json` | Microsoft for Education Daily: every episode (newest first), hook, counts, cover, video location |
| `daily/edu/data/episodes/<date>.json` | one of its episodes: updates (title, summary, who it's for, status, education-specific or not, chapter, date, sources), TL;DR, transcript, ticker, notes, post links |
| `daily/th/data/index.json` | The Transhuman Daily: every episode (newest first), hook, counts by pillar, forecasts touched, cover, video location |
| `daily/th/data/episodes/<date>.json` | one of its episodes: stories (title, summary, pillar, evidence, chapter, badge, date, sources, forecast links), TL;DR, transcript, ticker, notes, post links |
| `daily/th/data/links.json` | every forecast link in its episodes, newest first (forecast id and key, relation, note, episode, story, source), merged into the tracker by `app.js` |
| `daily/forecast/<id>.html` | a forecast's share link (peterxing.com/daily/forecast/&lt;id&gt;): its title, description and preview card (`og:*`, `twitter:*`), then the forecast on the site |
| `daily/forecast/<id>.png` | its 1200×630 preview card |
| `daily/forecast/index.json` | every share page: the forecast's words, best guess, window, odds, domain, state and verdict, the card's version (`v`) and the page's address; the shows' `social.js` read it from the live site to write their forecast comments |

Story links store the forecast's `id` and `key`, so if the Guide reorders or rewords its forecasts the tracker still
resolves them (and flags wording that changed after the link was made).

## Credits

Hosted by Claudia, an open character by [anabology](https://claudia.gallery). News belongs to the publishers linked on each
story; article screenshots in the videos belong to their publishers. Fonts: Anton, Inter and JetBrains Mono (SIL Open Font
License 1.1, see `daily/fonts/OFL.txt`).
