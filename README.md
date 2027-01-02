# The Singularity Daily

**The last 24 hours in superintelligence, in three minutes, every day** — with every story checked against the forecasts in
[*The Hitchhiker's Guide to the Singularity*](https://peterxing.com/#/guide), which lives on the same site.

**Watch:** [peterxing.com](https://peterxing.com) · [RSS](https://peterxing.github.io/singularity-daily/daily/feed.xml) · [the weekly by RSS](https://peterxing.github.io/singularity-daily/daily/weekly.xml) · [every episode as a release](https://github.com/peterxing/singularity-daily/releases)

The show's address is **peterxing.com**. This repository's GitHub Pages site
(peterxing.github.io/singularity-daily) hosts the files that peterxing.com serves; people who open it directly are
forwarded to peterxing.com (add `?stay` to the URL to view the copy itself).

## What's on the site

One page holds everything the show publishes, and shows one part of it at a time (since 23 December 2026; before, it was one
very long page). The bar along the top, under the thumb on a phone, has five groups: **Today** (the front page, Stories, The
week), **Forecasts** (Predictions vs reality, Right or wrong, Which path?, and Members once that's open), **Frontier**
(Benchmarks, Problems solved), **The Guide** (the book, the author) and **Shows** (every episode, The Transhuman Daily,
Microsoft for Education Daily, About the show), then **Play**, the games (a page each, with a row of their own under the bar).
Every address below opens its own part.

- **The front page** — one line on what the site is; the countdown (below); the Horizon, a chart of every forecast in the
  Guide by date and odds, with time itself bending around its best guess for superintelligence (point at a dot, or tap it, to
  read its forecast); today's episode and its leading stories; where the forecasts stand (the verdicts so far, the path we
  appear to be on, what's moving now); the frontier (the benchmark leaders, the tally of problems solved and the labs); the
  games; the book; the week in the forecasts; the other two shows; and lines inviting readers to support the show
  (`/support`) and to book Peter to speak (`/speaking`), which the footer also links to.
- **Countdown to the singularity** — a clock ticking down to the start (midnight, Sydney time) of the
  best-guess month of the Guide's forecast that superintelligence emerges (today May 2028, window January–September
  2028, at the Guide's odds), with a link to that forecast and its test. It finds the forecast by its wording
  ("superintelligence emerges" or "arrives") in `daily/data/predictions.json`, so it moves whenever Peter revises the
  forecast. During that month it says the month is here; once the month has passed it shows the forecast's verdict.
- **Today** — the newest episode, its TL;DR, a clickable transcript, and the forecasts the day's news moved.
- **The stories** — every story in the episode, grouped by the show's chapters, with its source and a plain-language note on
  each forecast it touches.
- **The week in the forecasts** (`#/weekly`) — every Friday, the three developments from the week's episodes that changed
  the outlook for a forecast, and one practical implication. Under each is the forecast it moved, in full: its odds, its
  best-guess month, and its verdict once it has one, or until then whether the story is evidence for it, an early sign or
  evidence against it. It has its own feed, `daily/weekly.xml`.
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
  the frontier models on the tests that matter most. First the state
  of the art on each benchmark (its leader and, for Epoch AI's long-running benchmarks, its climb since 2024 and the best a
  year ago), then a sortable table of 10–16 frontier models with each one's best score on every benchmark (across its
  reasoning-effort settings), its parameters (the lab's own figure, else the
  [LifeArchitect.ai Models Table](https://lifearchitect.ai/models-table/)'s, "est." where it's an estimate), context window,
  price and a link to its system card or model card. Scores come from [Artificial Analysis](https://artificialanalysis.ai/)
  (its Intelligence Index, HLE-Diamond, Terminal-Bench 4.1, FrontierCode 2.0, GDPval-AA) and
  [Epoch AI](https://epoch.ai/benchmarks) (the Epoch Capabilities Index, GPQA Diamond, ARC-AGI-2, SimpleQA Verified,
  FrontierMath Tiers 1–3 and 4, FrontierSWE; data under CC BY 4.0), refreshed every day by the site sync, as is
  [Dune Bench](https://dunelegacy.com/dune-bench.html) (since 24 December 2026, Peter's request), a community benchmark from
  the makers of DuneCity, an open-source strategy game: how many points out of 100 each model averages over nine games, more
  the faster it wins them, when it decides what to build and research and the game's own AI commands its army. (Until
  2 January 2027 it was the share of 40 games each model won; its makers then started again with a new test, whose results
  players send in and nobody checks, so only models another source here lists are shown.) The ranking is the newest version
  of the test that five or more models have finished. Few of its models are on the board, so its card (at
  `#/benchmarks/dune-bench`) has its whole ranking beside it, with a line at what the game's own AI scores. The board keeps
  up with each lab's latest releases (since 12 December 2026): a new model joins as soon as Artificial Analysis scores it,
  and an older one comes off when its lab supersedes, deprecates or withdraws it, but never while it still has the best
  score among the board's models on any benchmark. A score its source stops publishing stays too (since 12 December 2026,
  Peter's request: "make sure older models like gpt-6.2 astra retain their previous benchmark scores like AA Index"):
  Artificial Analysis takes deprecated models off its leaderboard (GPT-6.2 Astra on 11 December 2026), so the board shows
  the last score it published, marked "as of" that date, and a model it no longer lists keeps the context window and price
  it last listed (`benchmarks.py` keeps them in a ledger in `benchmarks.sources.json`). Models not everyone can use are on
  the board too (since 1 January 2027, Peter's request: "include closed beta / internal models / preview models in the
  benchmarks in the daily automation"): beside its name each says what it is (closed beta, preview, restricted, internal or
  public preview), linked to its lab's page that says so, and underneath, who can use it. One joins for its place on the
  Intelligence Index, or on Epoch AI's ECI when the index doesn't list it, and never takes the place of a model anyone can
  use: Grok 4.7 stays for as long as Grok 5 is in closed beta. One that no independent evaluator has scored shows its lab's
  own figures, greyed and never ranked.
- **Problems solved** (`#/solved`, one list at `#/solved/<millennium|hilbert|smale|landau|erdos|strings2000>`, one of its problems
  at `#/solved/<list>/<problem>`, as in `#/solved/hilbert/riemann-and-primes`, AI's
  discoveries at `#/solved/ai`, one month's at `#/solved/ai/<yyyy-mm>`, a lab at
  `#/solved/<gravity-lab|chiral-lattice|de-sitter-lab|ruliad-lab|shape-of-now|afterlight|light>`, the Hypothesis Atlas at
  `#/solved/hypothesis-atlas` and one of its studies at `#/solved/hypothesis-atlas/<number>`;
  since 13 December 2026, Peter's request: "embed this Light
  Geometry solution ... as an example of the direction we're heading towards solving all maths and physics. also include all
  the maths, physics and other science problems solved to date out of all problems, and include this in the daily automation")
  — the great open problems of mathematics and physics and how many are solved. First the tally across six
  famous lists (the Millennium Prize Problems, Hilbert's 23, Smale's 18, Landau's 4, the Erdős problems and the ten problems
  physics set itself at Strings 2000), how many Millennium problems have AI-made proofs being checked, and how many
  mathematical discoveries AI has made since July 2026, with every one of the problems drawn under it; then the labs (below), each
  loaded in place only when a reader asks
  for it, and the Hypothesis Atlas's map of its studies; then each list with every problem's status (solved, claimed and being
  checked, partly solved, open or too vague to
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
- **The Guide** — *The Hitchhiker's Guide to the Singularity* (`#/guide`): its contents, with the three routes through it drawn
  down the edge, its chapters, read in place (`#/guide/chapter-N`), and the author. The chapters and author notes are read live
  from the Guide's published page and data on the same origin (`/guide` and `/author.json`), so they never go stale. Since 1 January
  2027 the chapters are a living edition, revised every day by the publisher's `book.py`: the odds, months, verdicts and counts in
  them are filled in from this site's own data, each says under its title when it last changed and why, and the contents names the
  latest. The Kindle and paperback editions are the long version, as it stood on 12 November 2026. The site no
  longer links to the legacy `/guide` page, but it is still the source of the chapter text, so it has to stay deployed. Elsewhere
  (the Pages copy) the section points readers to peterxing.com. The book is also sold on Kindle
  ([amazon.com.au/dp/B0HRRCXLRY](https://www.amazon.com.au/dp/B0HRRCXLRY)): the front page, the section's intro, the
  end of every chapter in the reader, the author note, About the show and the footer link to it.
- **Every episode** — the archive. The page checks for a new episode, verdict or revision every ten minutes while it's open.
- **The Transhuman Daily** (`#/transhuman`, one episode at `#/transhuman/<date>`, one story at `#/transhuman/<date>/<story>`) —
  a third daily show from the same pipeline, made with Transhumanism Australia: the last 24 hours in
  super longevity, super wellbeing, super intelligence and frontier tech in three minutes, with every story's pillar, how strong
  its evidence is ("in mice", "Phase 3 trial", "approved") and its sources, the episode's transcript, and every episode. Its
  stories are mapped to the Guide's forecasts by the same rules as the Singularity Daily's, so they show on the story cards
  and in **Predictions vs reality**, the verdicts and "moving now", labelled as the Transhuman Daily's. Its share link,
  **peterxing.com/daily/transhuman** (`daily/transhuman.html`), carries the show's own preview card and opens the section.
  (The same episodes also go on transhuman.com.au/daily.)
- **Microsoft for Education Daily** (`#/education`, one episode at `#/education/<date>`) — a second daily show from the same
  pipeline: the latest Microsoft updates for schools, universities and
  TAFEs in three minutes, with every update's audience ("For teachers", "For school IT"), its status (out now, rolling out,
  preview, coming) and its sources, the episode's transcript, and every episode. Its share link,
  **peterxing.com/daily/education** (`daily/education.html`, which GitHub Pages serves for that address with no redirect),
  carries the show's own preview card and opens the section. Episodes before 2 November 2026 aired as The Microsoft Daily.

A link to any part (`#/education`, `#/scorecard/changes`, `#/forecasts/2028` …) opens its view at once, scrolls to its place and
holds it there for a few seconds while the view fills in, until the reader scrolls, taps or presses a key. Back returns to where
the reader was. A playing episode moves to the corner while they look around.

Every forecast also has a **share link** of its own, **peterxing.com/daily/forecast/&lt;id&gt;** (`daily/forecast/<id>.html`,
since 28 November 2026): a page carrying that forecast's own preview card for X, LinkedIn and Facebook, an image of the
forecast (`daily/forecast/<id>.png`, 1200×630: its words, best-guess month, window and odds, or a horizon's conditional ones,
its domain and, once it's due, its verdict), which then opens the forecast on peterxing.com (`#/forecasts/<id>`; a due one
opens on its verdict; add `?stay` to see the page itself). The shows' posts link these in their comments, one comment per
forecast the day's stories touched, so each link shows its forecast's card. Crawlers don't run scripts, so they stay on the
card; the page has no meta refresh, which Facebook's crawler would follow to the home page's card instead.

**The game** (since 23 December 2026) is at **peterxing.com/play** (`play.html`): *Singularity: Clash of Futures*, a platform
fighter crossed with a lane battler and an age-building strategy game (Peter's request, 22 December 2026: "reimagine the game to
make it more fun, engaging and multiplayer like a mario smash brothers cross with dota 2 and age of empires but using the future
predictions for all the abilities and themes"). Every ability, breakthrough card, building and world event is one of the Guide's
forecasts and rolls its real odds, which the game reads from `daily/data/predictions.json` as it loads, so a revised forecast
changes the game the same day; once a forecast is judged (`daily/data/scorecard.json`), right always comes true, wrong never
does, and partly is a coin toss. A match clock runs from December 2026 to December 2040, players can call each coming forecast,
and the end of a match is a front page from the future it made. It's played alone against bots, on one screen, or online:
players' browsers connect to each other (WebRTC), introduced by PeerJS's public server, so the Versus screen says before anyone
connects that the people you play with could see your IP address. Nothing about how anyone plays is collected.

**Versus** (since 24 December 2026, Peter's request: "enable multiplayer mode for other players to verse each other online") is one
against one unless asked for otherwise. Few people are ever online at once, so everything is arranged for them to meet
(`net/online.js`, `net/room.js`): *Find an opponent* puts everybody through the same few public rooms, whatever they asked to play, with
those who asked for the same thing first; whoever is alone fights a bot, and the next person to arrive breaks in on that match ("A
challenger") and a new one starts between the two of them; somebody left alone in a later room keeps looking in on the earlier ones; and a
room whose host has touched nothing for 90 seconds closes. *Challenge a friend* gives a link, and whoever opens it before the host's phone
is back from sending it is kept knocking for a minute. Once people are playing, a newcomer takes a bot's place. There is **no relay**: PeerJS's
own (`eu-0` and `us-0.turn.peerjs.com`) no longer exist, so two networks that won't let each other in, most often two phones on mobile data,
can't play each other and are told so. A free account with Metered or Cloudflare would fix that; it would go in `ICE` in `net/link.js`.

**Which one is you** (since 26 December 2026). A match has up to eight heroes in it, and on a phone each is about half a centimetre tall, so a
pointer stays over your own (`Mark` in `ui/place.js`), warming with your percent as the big number does. It says "You" from the countdown until
the fight is under way, and again each time you're back on the stage; when several people share the screen it has their numbers. A hint points at
you already, so while one is up the pointer isn't, and nothing is offered at your Core or on a pad until the word "Fight" has gone.

**All four powers** (since 2 January 2027). A hero's file (`ui/file.js`) shows its four powers, each a forecast with its odds, all at once. On a big
screen a power's name, its date and its odds share a line and what it does runs the full width under them, so the ultimate, the last of the four,
isn't cut off by the bar below. On a phone they're four tabs, in the order of the buttons in a match, over what the one you've tapped does and its
forecast; before that a phone had room for one power and the top of the next. In a match, the board asks for a call only on a forecast that's still
open. One the site has judged right or wrong is announced and asks nothing (`show` in `ui/next.js`): since 1 January the first two on the clock,
AGI and the grid, are both judged, so what used to come first was a question with its answer printed beside it.

**Phones.** A match on a touch screen takes the whole window (`is-taking`), and `guard` and `fit` in `main.js` keep the page still under it:
Safari takes two busy thumbs for a pinch or a double tap whatever `touch-action` says, so both are refused where they start, and if the page was
zoomed before the match began the game is drawn to fit what can be seen (Peter's iPhone Duo got stuck zoomed in, 24 December 2026). In a match
nothing may wait for a `click`, which a phone doesn't send while another finger is down: use `press` from `ui/dom.js`. Pause has *Leave full
screen*, for playing in the page. The layout comes from the box, not the device: `low` is a phone on its side (`data-tight` when it's a small or
folded one), `tall` one held upright (`data-short` when there's little height, as there is with Safari's bars showing), `wide` everything else.

It all runs in the browser from `daily/play/clash/`, with no build step: `data.js` is the design (heroes, abilities, cards, events,
maps, words; **change its words and forecasts only with Peter**), `sim/` the match (the same seed and inputs always give the same
match), `net/` rooms and prediction, `view/` the 3D picture (three.js), `audio/` the sound (synthesised, no audio files), `ui/` the
screens, `main.js` and `boot.js` the way in. `odds-fallback.js` is a snapshot of the odds for when the live file can't be read.

A visit asks for over a hundred small files, so how they load matters. `play.html` asks for the ones the title starts from all at once
(its `preload` and `modulepreload` lines), which about halves the wait for it on 4G; rename one and its line there has to follow. `boot.js`
sends for the 3D view's at the same time. Now and then a file doesn't arrive, so everything after the title comes through `load.js`, which asks again and
makes sure that a file and all it imports are there before using them (Safari never asks twice for a module that failed): use
`load('ui/x.js')`, not `import()`, for anything loaded later. The screens that come next are fetched quietly once the world is up, and
when something truly can't be had the game says so.

`play.html#shot=title` (or `#shot=<hero>`, `#shot=<year>`) poses the world with nothing over it, for pictures: the share card
`daily/play/clash-og.jpg` and the front page's `daily/play/clash-key.webp` were made that way. Under the game, `daily/play/cast.js`
lists every hero, power, event and card with its forecast and today's odds, from the same data. The show's morning automation runs
`engine/build/game.py check`, which reports a forecast the game uses that the Guide has dropped or any claim here that the game
contradicts, and the show's end card promotes the game on alternate days. The site links it from the bar ("Play"), the front page,
under the paths in Which path are we on? and the footer.

**The first game** (since 12 December 2026, Peter's request: "embed this game into the website and use it for promoting
peterxing.com") is at **peterxing.com/navigate** (`navigate.html`; it was at `/play` until 23 December): *Singularity: Navigate the
Future*, Peter's 3D game of the possible futures of AI. The game itself runs from
peterxing-singularity.peterxing.chatgpt.site and is framed here, filling the first screen (its own full-screen button works,
since the frame allows it), so it updates whenever Peter updates it there. Because he keeps changing it, the site's own words
about it stay general ("the possible futures of AI"), and the page quotes the game's own words (its premise and tagline,
"In the game's own words") from `daily/data/game.json`, which `publish.py` writes on every rebuild from the same daily check; it
also reports what changed in the game since the day before, and whether the game's own copies of the forecasts and the path map
are behind the site's. Its share card is `daily/play/og.jpg`, drawn from the game's own key art, which is also
`daily/play/key.webp`. If chatgpt.site ever refuses to be framed, the page's fine print links to the game directly.

**The arcade** (since 27 December 2026, Peter's request: "incorporate these games into the play section") is three more of Peter's games,
each framed on a page of its own like the first: *Singularity: e/acc vs EA* (**peterxing.com/eacc-vs-ea**, from
singularity-five.peterxing.chatgpt.site), a five-a-side arena battle over how fast AI should go, for up to ten; *Neural Clash*
(**peterxing.com/neural-clash**, from neural-clash.peterxing.chatgpt.site), a one-on-one fighter; and *Vector Raid*
(**peterxing.com/vector-raid**, from vector-raid.peterxing.chatgpt.site), a side-scrolling shooter for one or two. All three share one
cast, the people who argue over AI's future, so they're satire and each page says so; the site's own pictures of them (posters and
share cards in `daily/play/arcade/`, made from the games' own scenes) show the games' robots and none of those people's faces.
What makes them the Daily's is the list under each, "What they've really predicted" (`cast` in `daily/page.js`): the people in the game
who are among the forecasters this site keeps score of, with the next date each has given for AI, from `daily/data/forecasters.json`, and
in the two games that can open on a chosen fighter (`?hero=<name>`) a link to play as them. `?room=<code>` goes along to the game too.
Online play goes through each game's own server, not between players' devices. The show's daily `engine/build/game.py check` reports a
game that stops loading or can't be framed any more, and anything its page here says that the game no longer does.

**Lifelong Loop** (since 2 January 2027, Peter's request: "add lifelong loop in the play section and promote it in the microsoft for
education daily shows") is at **peterxing.com/lifelong-loop** (`lifelong-loop.html`): Peter's free, open-source game about learning in
Singapore, in which you take four friends across the island by learning bus, MRT, bike or plane, from preschool to night class at 42, and
design AI helpers that keep people in charge. It runs from peterxing.github.io/lifelong-loop (its own repository,
[`peterxing/lifelong-loop`](https://github.com/peterxing/lifelong-loop), which publishes it) and is framed like the arcade. It isn't about
the forecasts, so what its page sets out is what's real in it (the map and the family guide) and what isn't (the people, and any school's
part in it), with the one forecast about education beside them. Safari forgets what a framed page has saved when it closes, and this is a
long journey, so the page also links to the game's own address. Its picture (`daily/play/loop-key.webp`) and share card
(`daily/play/loop-og.jpg`) are from the game. Microsoft for Education Daily's last scene sends its viewers here once the homework's done,
and its section has a card for the game beside the player. The daily `game.py check` watches what the page says of it.

**The games that run at their own addresses** (those three, the first and Lifelong Loop) are framed by `arcade` in `daily/page.js`. On a big screen the
game fills the first screen. On a phone there's too little room for that between the bars, an iPhone can't put a framed game in full
screen, and a page that two busy thumbs have zoomed can't be zoomed back, so the game waits behind its picture until *Play*, then has the
whole window, with a thin bar for the way out: across the top, or beside the notch when the phone's on its side. *Close*, or going back,
ends it. All six games share the row under the bar (each page has its own copy of it: add a game to all six), and the strip under a
game drops out of the first screen before the game gets any smaller than it was without that row.

**The labs** (since 13, 22, 24 and 25 December 2026 and 1 January 2027, Peter's requests) are interactive models of new physics
papers, of big ideas about physics and of one thought experiment, each shown in Problems solved and at an address of its own, framed
full screen like the first game: the **Gravity Lab** (**peterxing.com/gravity-lab**, from gravity-computer-lab.peterxing.chatgpt.site:
the first of six December 2026 papers on gravitational collapse written by an unreleased OpenAI model, in which waves of gravity run a
program that keeps a collapse going with no black hole to hide it; OpenAI has checked its main results in Lean, and the site links that
too), the **Chiral Lattice Lab** (**peterxing.com/chiral-lattice**, from chiral-lattice.peterxing.chatgpt.site: Nathaniel
Craig's December 2026 paper putting theories like the Standard Model on a grid, written with extensive help from OpenAI's GPT-Ada),
the **de Sitter Lab** (**peterxing.com/de-sitter-lab**, from de-sitter-lab.peterxing.chatgpt.site: De Luca, Silverstein and Torroba's
December 2026 paper on an accelerating universe in M-theory), the **Ruliad Lab** (**peterxing.com/ruliad-lab**, from
ruliad-lab.peterxing.chatgpt.site: a hands-on introduction to the ruliad, Stephen Wolfram's idea of every possible rule running at
once, from his 2021 essay), **The Shape of Now** (**peterxing.com/shape-of-now**, from
the-shape-of-now-multiverse.peterxing.chatgpt.site: since 26 December it opens on a made-up day in Singapore, one text message and
six small choices that make 64 versions of it, and keeps the physics behind "Explore physics": why two people moving past each other
don't share one "now", which is tested relativity, carried on into a hypothetical multiverse and Wolfram's observer theory, which
aren't tested), **Afterlight**
(**peterxing.com/afterlight**, from afterlight-vacuum.peterxing.chatgpt.site: a thought experiment in which empty space remembers the
order of two flashes of light, with no evidence for it and no paper of its own, so the site names the nearest published physics
instead) and **Light Geometry** (**peterxing.com/light-geometry**, from
light-geometry.peterxing.chatgpt.site, with `?view=particles|gravity|matter|energy` for one of its sections: an interactive
periodic table of Hopf fields that models an anonymous November 2026 preprint on Zenodo). None of the four papers is peer
reviewed, nor are the essays or the thought experiment, and the site says so wherever a lab appears: they're examples of where maths
and physics are heading, not solved problems, and they never count in the tallies. Each page quotes the app's own description, names
its paper (or what it rests on instead: title, authors, date and any newer version) and shows the Solved section's numbers, all from
`daily/data/problems.json` (`daily/page.js`), with buttons to share it. Share cards and posters are in `daily/labs/` and
`daily/light/`, made from screenshots of the apps. The daily refresh also checks each app still allows framing; if one ever stops, its
page and the section link to it directly. The labs stand in the board's order, Light Geometry last, and the first is the one that's
open when the section loads, so the newest paper goes first. The layouts hold any number of them without a hole: the gallery's names
stand in one column beside the lab that's open, three to a row on a tablet and two on a phone, where the first takes whatever room the
last row would leave empty, so all of them show at once; and on the front page the Hypothesis Atlas takes what's left of the labs' last
row (one place of four beside seven labs). The labs' own pages show the others seven to a row, four on a tablet.

**The Hypothesis Atlas** (**peterxing.com/hypothesis-atlas**, from hypothesis-atlas-48.peterxing.chatgpt.site; since 26 December 2026,
Peter's request) isn't one lab but many small untested ideas (72 when it arrived, eighteen in each of four subjects), each with a model
to run beside a rival explanation's, a three-page paper and two 25-second films. So under the labs it has a map of its own
(`daily/atlas.js`), which draws every study as its model does: the line its idea predicts and the line its rival does, with the space
between them filled, because that space is what an experiment would have to find. The study that's open has its picture (loaded from the
app), its question and a dial: what you'd change, and what you'd measure if the idea is right or if its rival is. It opens on a
different study each day, whose question is also on the front page. Its studies are in `daily/data/atlas.json`, fetched only when a
reader comes near them; the production project's `engine/build/problems.py` pulls them each day from the app's own script and works out
the lines from the app's own models (`engine/build/atlas.mjs`), so when the app gains studies the map does too. A study has an address
here (`#/solved/hypothesis-atlas/67`) and on the Atlas's page (`/hypothesis-atlas#67`). None of it is peer reviewed or tested and every
number is simulated, which the site says beside it. Its films play only in the app: chatgpt.site doesn't serve parts of a file, which
Apple says a video's server must do for Safari, so they may not play on an iPhone.

It tracks the news, not the odds: the Guide's probabilities are Peter's own and change only when he revises them. A story
that is "evidence for" a forecast shows part of its claim happening; only the test, once the forecast is due, says whether
it came true.

## The design

Peter's brief, 22 December 2026: "keep the content from the website but improve it daily, everything based on your opus 5.6 max
taste in web design". The site was redesigned that week, and a daily run (1:30pm Singapore time, the production project's
`automation/design.md` and `design/design.mjs`) makes one more improvement a day, or none if nothing would be better. It
publishes only what passes its checks: every word and link still there, nothing wider than its screen at five widths, readable
contrast in both editions, old links still landing, no script errors, and no heavier than before.

**The idea.** A book of dated forecasts, held up against the news every morning. Two materials carry it. Things you *read* are set
like print: ruled columns, generous type, no boxes. Things you *operate* (the player, the Horizon, the labs, the game) are framed
like screens.

**Type.** Three families, each with one job: *Anton* is the show's voice (hooks, titles, numerals), *Newsreader* is the paper's
(headlines, forecasts, chapters), *Schibsted Grotesk* is the interface and running text. Don't use tabular figures in Schibsted
Grotesk: they widen its full stops.

**Colour.** One signal colour, orange: the present moment, the thing that's moving, the button to press. Green, amber, rose and
blue only ever mean right, partly right, wrong and someone else's. Every colour is a token at the top of `daily/base.css`, once
for each edition: **night**, the default, and **day**, a light page for reading (the half-circle in the bar; kept in the
reader's own browser as `sd-edition`). A new colour goes there or not at all.

**The Horizon** (`daily/front.js`) is the site's signature: x is time, y is the odds, the size is how much news a forecast has
had. The grid bends around the Guide's best guess for superintelligence, but the dots never move, so the chart stays true. Its
labels take whichever spot hides the fewest dots, or go unsaid.

**Today's news** on the front page is held against the book (`heads` in `daily/front.js`). Beside the lead story comes each forecast
the day's stories bear on, soonest first: its odds and its month over a gauge, the whole claim, then those stories and how each one
bears on it. Before 28 December the headlines carried marks that nothing explained, and the forecasts were a list under the player,
cut off mid-word; the episode's own page still has that list. Headlines that bear on no forecast go under the lead, for as long as
the forecasts beside them run, and take the forecasts' place on a day with few.

**The shows' players** are their posters, whole, until they're played: a tab in the corner says how long the episode runs, pressing
anywhere on the poster plays it, and that's when the browser's own controls come in (`sdPoster` in `daily/app.js`, which the other two
shows use as well). Before 29 December those controls were there from the start, printed across the foot of the poster, where its
title, the show's name and the date are. The tab is at the top right because no poster so far has its title there; a button in the
middle, the usual place, sits on the titles of most of the older ones. A player that's been started is left alone when the page
checks for new data.

**The map of the paths** (`drawPaths` in `daily/app.js`) draws what Which path are we on? is about: each named path is a line from
today through its answer to every question, as thick as its share once the evidence is in, with the one we appear to be on in blue.
On a laptop or anything wider the lines run across to their names; on anything narrower they run down through the answers, with the
names in a list. Lines that end alike run side by side, and the last question's answers go from lost to safe, the other way round
from the page's own list, because that's how the lines cross least. Pointing at a path follows it alone and clicking it goes to its
card; on a touch screen the first tap does the one and the second the other. Before 30 December a reader had to put each path
together from rows of words. Under the map, a question's three answers line up row by row, though only one of them has the
evidence's line over it.

**Every problem, by number** (`prField` in `daily/app.js`) is what Problems solved's tally counts, drawn right under it: a row for each
famous list, each of its problems by its number in its status's colour, with an orange line under it if AI took part, and the Erdős
problems, which the site only counts, as a field of dots that fills from the left: the solved, then the open ones with a
computer-checked proof no one has digested yet, then the rest. Pointing at a number says which problem it is, and clicking goes to
its place in the lists further down, opened; on a touch screen the first tap does the one and a second the other. The numbers are
kept from the Tab key and from screen readers, because those lists say all of it in words. Before 31 December the tally had one thin
bar, which hid that nearly every solved problem is one of Erdős's, and the lists it speaks of came nearly four screens later, or
seven on a phone, after the labs.

**The Guide's page** opens the book. Its first button is the way in to the first chapter (before 1 January the only one sold the
Kindle edition, and "Read it free right here" was just words beside it), and its chapters are a contents page (`renderBook` in
`daily/app.js`): a line each, with its number, its name, what it says and how long it takes. Down the edge run the three routes the
Guide names, each a line from its name through its own chapters to the last of them; pointing at a route, or at a chapter on it,
lights the whole route. They used to be told apart by blue, green and rose, which everywhere else here mean someone else's, right
and wrong, so now it's their place that does it, and every chapter says which it's on. The minutes are the site's own count, at 230
words a minute, and the totals add up the ones shown. What AGI and ASI mean is in the margin.

**Benchmarks on a phone** are rows, as the forecasts are: the best score over the climb to it, the way odds sit over their gauge, then
the test and who leads it. Tapping a row opens the rest of its card (`foldBench` in `daily/app.js`), and so does a link to that
benchmark (`#/benchmarks/gpqa`). As full cards, the thirteen of them took seven screens, and the models table came after that.

**The files.**

| File | What it does |
| --- | --- |
| `index.html` | the Daily's sections in order; `data-in` says which views each belongs to |
| `daily/base.css` | what every page shares: fonts, colours, the bar, buttons, the footer |
| `daily/site.css`, `daily/page.css` | the Daily's own styles; the standalone pages' (the games, the labs, speaking, support) |
| `daily/look.js` | in every page's head: the reader's edition, typographic quotes, and what a line never splits (a day and its month, an initial and its name, a short sum such as n² + 1); the data keeps plain quotes and spaces |
| `daily/route.js` | before anything is drawn: which view an address opens, and where links to the old layouts go |
| `daily/app.js` | loads the data and draws every view; `daily/front.js` the front page, `daily/atlas.js` the Hypothesis Atlas's map, `daily/th.js` and `daily/edu.js` the other shows, `daily/members.js` the members' part |
| `daily/page.js` | the standalone pages: the labs' and the first game's words, the framed games and who's in them, the share buttons |

Every asset is loaded with `?v=<date><letter>`, which changes with each design release so readers' browsers fetch the new one.
Inter and JetBrains Mono stay in `daily/fonts/` because the forecasts' share cards are drawn with them.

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
`/daily/*`, `/support`, `/speaking`, `/play`, `/eacc-vs-ea`, `/neural-clash`, `/vector-raid`, `/lifelong-loop`, `/navigate`, `/light-geometry`,
`/chiral-lattice`, `/de-sitter-lab`, `/ruliad-lab`, `/shape-of-now`, `/afterlight`, `/hypothesis-atlas`, `/gravity-lab` and `/2027` here. `/support` is
`support.html`, the supporter page (US$5 a month or a tip,
through Stripe Payment Links in Transhumanism Australia's account); `engine/build/support.js page` in the
production project fills in its links and prices (`data-pay`, `data-price`) from Stripe. `/speaking` is `speaking.html`, Peter's speaking page (keynotes, the AI futures briefing and
workshops), written by hand here with its photos and share card in `daily/speaking/`; the briefing's deposit button is the
Payment Link that `engine/build/support.js speaking` makes in the same Stripe account. `/play` is `play.html`, the game
(above), and the other games' and the labs' pages are named after their addresses. The front page and the footer link to them;
`assemble_pages.py` publishes only the root files it lists, so a new root page needs adding there too. Links made for the
Guide's old homepage are handled by `daily/route.js`, which opens the same place on this page: `/#chapter-3` the chapter,
`/#event-2027-1` the forecast (in What it got right or wrong once it's due), `/#year-2030` that year of Predictions vs
reality, `/#post-superintelligence` the horizons, `/?fd=economic` Predictions vs reality.

A second daily automation ("Singularity Daily — site sync", early afternoon Sydney time) is the safety net: it publishes
any rendered episode the show's own run didn't, writes the verdict for any forecast that has just fallen due (and the
Friday digest), refreshes the forecast snapshot from the Guide and records any revision (`publish.py sync`), and checks
that peterxing.com serves the newest commit: `sync` waits for GitHub Pages to deploy it (reading `daily/build.json`),
including any redeploy, and says why not if it doesn't.

**The forecast for 2027** (**peterxing.com/2027**, `2027.html` with `daily/2027/`; since 28 December 2026, Peter's request) is a special,
not an episode: a 2:53 film of a weather house with a room for each month, showing the Guide's forecasts for 2027 and a few other
people's, with their odds on 27 December 2026. Until it plays, the house is the menu: each window starts the film at its month. The rooms
are laid out below it, each with its forecasts, and `daily/2027/house.js` adds their marks, any odds that have moved and Peter's score from
`daily/data/`, so the page is marked as the year goes on. A month has an address (`/2027#march`). The film is the release `special-2027`
(never marked Latest), which `assemble_pages.py` copies into the Pages site (`SPECIALS`). Its script, sets and sound are in
`C:\Users\peterxing\code\sd-2027`.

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
| `daily/data/benchmarks.json` | the Benchmarks section: each benchmark (name, group, what it measures, source, its state of the art with model and date, the best a year ago and its history where long-running, and Dune Bench's whole ranking) and each frontier model on the board (lab, release date, open weights, context window, price, parameters with where they come from, system card, who can use it when not everyone can (`access`), and its best score on each benchmark with the reasoning-effort setting, or its lab's own figures (`lab`) when no source has scored it), from the production project's `benchmarks.json` and what `engine/build/benchmarks.py refresh` pulled |
| `daily/data/markets.json` | the prediction markets: each platform (what it is), and each question on the board (platform, its own words and outcome, link, topic, the Guide forecast or predictions it tests and how it differs, status and result, close date, the month it sits in, its odds now with 7- and 30-day moves and 120 days of history, bid and ask and volume or Metaculus forecasters, the Community Prediction where Metaculus's API shares it, its embed link, and an excerpt of its rules), from the production project's `markets.json` and what `engine/build/markets.py refresh` pulled |
| `daily/data/game.json` | the first game's own words (name, subtitle, premise, tagline and description), as the production project's daily `engine/build/game.py check` last read them from the game, with when they last changed (peterxing.com/navigate quotes them), and `arcade.cast`: which of the tracked forecasters are in the arcade's games |
| `daily/data/problems.json` | Problems solved: the totals; each famous list (what it is, who set it and when, its keeper, its tally, and each problem's status, who and when, whether AI took part, a note and its source; for the Erdős problems the database's counts); each science's open and solved problems as Wikipedia's lists name them, with the latest solved; AI's mathematical discoveries month by month and the latest ten (date, topic, field, people, model, review status, Lean, source); the labs (the site's words about each, the app's own words, its sections, whether it can be framed, and its paper); and the Guide forecast and prediction the section links, from the production project's `problems.json` and what `engine/build/problems.py refresh` pulled |
| `daily/data/atlas.json` | the Hypothesis Atlas's studies: each one's number, subject, field, title, question and what its model shows, its first dial (name, unit, stops and where it starts), what it measures, and what its idea and its rival predict at every point along the dial, worked out from the app's own models by `engine/build/atlas.mjs` |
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

Episodes 1 to 82 were hosted by Claudia, an open character by [anabology](https://claudia.gallery). News belongs to the publishers linked on each
story; article screenshots in the videos belong to their publishers. Fonts: Anton, Newsreader and Schibsted Grotesk, with Inter
and JetBrains Mono on the forecasts' cards (SIL Open Font License 1.1, see `daily/fonts/OFL.txt`).
