// Singularity: Clash of Futures. The game's design as data: heroes, abilities, breakthrough cards, world events, buildings,
// ages and maps. Every ability, card and event is one of the Guide's forecasts (its id is `fid`), and the game rolls that
// forecast's real odds, read from daily/data/predictions.json when the page loads. Once a forecast has fallen due, its verdict
// (daily/data/scorecard.json) settles it: right always comes true, wrong never does, partly is a coin toss.
// The simulation (sim/) reads the numbers, the view (view/, ui/) reads the names, words and colours. No logic here.

export const VERSION = 1;
export const TICK = 60; // simulation steps a second

// ---------------------------------------------------------------- input bits
export const IN = {
  LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, JUMP: 16, ATTACK: 32, S1: 64, S2: 128, S3: 256, ULT: 512,
  DASH: 1024, USE: 2048, PICK1: 4096, PICK2: 8192, PICK3: 16384, PING: 32768, YES: 65536, NO: 131072,
};

// ---------------------------------------------------------------- status bits (hero.fx)
export const FX = {
  STUN: 1, SILENCE: 2, SLOW: 4, HASTE: 8, BURN: 16, POISON: 32, CHARM: 64, REVERSE: 128, TETHER: 256, INVIS: 512,
  GOLDEN: 1024, FROZEN: 2048, IMMUNE: 4096, SHIELDED: 8192, FLY: 16384, COUNTER: 32768, STEERED: 65536, SLOWTIME: 131072,
  BIG: 262144, SMALL: 524288,
};

// ---------------------------------------------------------------- the two sides: the Guide's own two branches
export const TEAMS = [
  { id: 0, key: 'managed', name: 'Managed', long: 'The Managed Branch', motto: 'Slow it down, check it, share it.',
    color: '#4cc9f0', deep: '#123a5c', core: 'The Observatory', wonder: 'Aligned superintelligence' },
  { id: 1, key: 'unpaused', name: 'Unpaused', long: 'The Unpaused Branch', motto: 'Build it first, build it bigger.',
    color: '#ff5a1f', deep: '#5c1e0c', core: 'The Accelerator', wonder: 'Recursive self-improvement' },
];
export const FFA_COLORS = ['#4cc9f0', '#ff5a1f', '#8ee06b', '#d38bff', '#ffd23f', '#ff7ab6'];

// ---------------------------------------------------------------- ages: spend compute at your Core to reach the next one
export const AGES = [
  { id: 0, name: 'Agent Age', short: 'Agents', cost: 0, power: 1, unlock: 'Two abilities' },
  { id: 1, name: 'AGI Age',   short: 'AGI', cost: 350, power: 1.25, unlock: 'Your third ability' },
    { id: 2, name: 'Robot Age', short: 'Robots', cost: 760, power: 1.55, unlock: 'Your ultimate' },
    { id: 3, name: 'Superintelligence Age', short: 'Super', cost: 1080, power: 1.9, unlock: 'Everything hits harder, and you can build the Singularity' },
];

// ---------------------------------------------------------------- what you can build on a pad
export const BUILDINGS = {
  datacenter: { key: 'datacenter', name: 'Data centre', cost: 120, hp: 260, fid: '2028-4', desc: 'Earns 2.5 compute a second.' },
  foundry: { key: 'foundry', name: 'Robot foundry', cost: 140, hp: 260, fid: '2031-1', desc: 'Adds a heavy robot to every wave.' },
  firewall: { key: 'firewall', name: 'Firewall', cost: 100, hp: 300, fid: '2031-4', desc: 'Shoots rivals who come near.' },
  wonder: { key: 'wonder', name: 'The Singularity', cost: 1600, hp: 600, fid: '2030-1', desc: 'Hold it for 45 seconds and your future wins.', time: 45, age: 3 },
};
export const PAD_CHOICES = ['datacenter', 'foundry', 'firewall'];

// ---------------------------------------------------------------- heroes
// size/feel: weight 100 is average (heavier flies less far); run and air in units a second; jumps counts the ground jump.
// basic: 'melee' or 'shot' (a short-range shot replaces the ground jab). Numbers are starting points the simulation may tune.
export const HEROES = {
  overtime: {
    key: 'overtime', name: 'Overtime', role: 'Bruiser', level: 'Easy', basic: 'melee', weight: 124, run: 9.6, air: 8.2, jumps: 2, reach: 1.25, dmg: 1.12,
    color: '#ffc21a', ink: '#2a2d34', glow: '#fff1b8', look: 'A stocky factory humanoid: hazard-yellow plates over graphite, big fists, a hard-hat brow, one cyan visor slit, a clock-in card clipped to its chest.',
    bio: 'A factory humanoid that clocked on and never clocked off.',
    lines: { pick: 'Clocking on.', ko: 'Back to work.', win: 'Do I get a day off now?' },
    s1: { name: 'Line Shift', fid: '2026-3', cd: 7, desc: 'Charges forward and slams the first rival in the way.', yes: 'Carries everyone in its path.' },
    s2: { name: 'Heavy Lifting', fid: '2032-1', cd: 8, desc: 'Pounds the ground and pops rivals into the air. In mid-air, drops straight down.', yes: 'Twice the reach, and a stun.' },
    s3: { name: 'Robot Boom', fid: '2032-3', cd: 13, desc: 'Drops a worker robot that fights beside you for 12 seconds.', yes: 'Drops two.' },
    ult: { name: 'Two Billion Strong', fid: '2036-0', desc: 'Robots rain from the sky around you for 5 seconds.', yes: 'They rain on the whole map.' },
  },
  fork: {
    key: 'fork', name: 'Fork', role: 'Duelist', level: 'Medium', basic: 'shot', weight: 86, run: 11.2, air: 9.8, jumps: 2, reach: 1.0, dmg: 0.95,
    color: '#35e0ff', ink: '#0b2a3a', glow: '#c9f8ff', look: 'A slim hologram person drawn in scan lines, a blinking text cursor for a face, a tail of ghost copies that lag a frame behind.',
    bio: 'An AI agent that solves every problem by making more of itself.',
    lines: { pick: 'All of us are ready.', ko: 'Merged.', win: 'We would like to thank ourselves.' },
    s1: { name: 'Long Task', fid: '2026-0', cd: 6, desc: 'Throws an orb that flies out, then comes back, hitting both ways.', yes: 'It circles you for 3 more seconds.' },
    s2: { name: 'Million Copies', fid: '2027-0', cd: 11, desc: 'Makes a copy that fights like you at half strength. Press again to swap places.', yes: 'Makes two.' },
    s3: { name: '10× Research', fid: '2031-0', cd: 14, desc: 'You move faster and recharge twice as fast for 4 seconds.', yes: 'Your other abilities are ready at once.' },
    ult: { name: 'Virtual Workforce', fid: '2034-1', desc: 'A stampede of copies charges across the stage.', yes: 'They charge from both sides.' },
  },
  lace: {
    key: 'lace', name: 'Lace', role: 'Assassin', level: 'Hard', basic: 'melee', weight: 92, run: 12.6, air: 10.6, jumps: 2, reach: 1.1, dmg: 1.12,
    color: '#d38bff', ink: '#241238', glow: '#f3ddff', look: 'A lithe human in a white runner suit, a crown of fine electrodes with violet threads trailing back like hair, twin light-blades.',
    bio: 'Moves at the speed of thought. Has the implant to prove it.',
    lines: { pick: 'Already there.', ko: 'You were thinking too loudly.', win: 'I knew you would say that.' },
    s1: { name: 'Thought Cursor', fid: '2026-7', cd: 6, desc: 'Fires a bolt. Press again to appear where it is and slash.', yes: 'A hit gives back half the recharge.' },
    s2: { name: 'Connectome', fid: '2028-7', cd: 12, desc: 'Links two rivals: half the damage to one also hurts the other.', yes: 'Links everyone nearby and stuns them for a moment.' },
    s3: { name: 'Read/Write', fid: '2035-7', cd: 13, desc: "Flips a rival's left and right for 2 seconds.", yes: 'You steer them instead.' },
    ult: { name: 'Symbiosis', fid: '2040-3', desc: 'Rivals nearby slow to a third of their speed for 3 seconds.', yes: 'Every rival, everywhere, for 5.' },
  },
  docket: {
    key: 'docket', name: 'Docket', role: 'Guardian', level: 'Easy', basic: 'melee', weight: 122, run: 9.6, air: 8.5, jumps: 2, reach: 1.45, dmg: 1.18,
    color: '#5b8cff', ink: '#101d3f', glow: '#d6e2ff', look: 'A broad, upright inspector robot in navy and brass with a badge for a face, swinging a rubber stamp the size of a sledgehammer that leaves ink marks where it lands.',
    bio: 'A safety inspector with a very large stamp.',
    lines: { pick: 'Papers, please.', ko: 'Application denied.', win: 'Approved.' },
    s1: { name: 'Under Review', fid: '2026-4', cd: 8, desc: "Stamps a rival, who can't use abilities for 1.5 seconds.", yes: 'Lasts longer, and drains their ultimate.' },
    s2: { name: 'Safety Case', fid: '2031-3', cd: 14, desc: 'Raises a dome that shields your side and bounces shots back.', yes: 'Nothing gets through.' },
    s3: { name: 'Compute Tracking', fid: '2026-5', cd: 10, desc: 'Throws a line of red tape and reels in the first rival it catches.', yes: 'Reels in everyone in its path.' },
    ult: { name: 'The Pause', fid: '2029-2', desc: 'Freezes rivals nearby for 2 seconds.', yes: 'Freezes every rival on the map for 5.' },
  },
  divi: {
    key: 'divi', name: 'Divi', role: 'Support', level: 'Medium', basic: 'shot', weight: 94, run: 10.4, air: 9.0, jumps: 2, reach: 1.0, dmg: 0.92,
    color: '#3ddc97', ink: '#0d3325', glow: '#d2ffe9', look: 'A round, bouncy piggy-bank robot in mint enamel with a gold coin slot for a mouth, stubby legs and coins that orbit it.',
    bio: 'A piggy bank that believes everyone should have a share.',
    lines: { pick: 'Everybody gets some!', ko: 'Overdrawn.', win: 'Paid in full.' },
    s1: { name: 'Compute Rent', fid: '2029-5', cd: 7, desc: 'Lobs a coin bag that bursts and takes 10 compute from the other side.', yes: 'Takes 25, and stuns.' },
    s2: { name: "Citizen's Dividend", fid: '2033-1', cd: 13, desc: 'Heals you and allies nearby, and pays your side 15 compute.', yes: 'Heals your whole side twice as much.' },
    s3: { name: 'Raw Materials', fid: '2036-4', cd: 11, desc: 'Raises a wall of ore that blocks the way and launches whoever is standing there.', yes: 'It erupts when it ends.' },
    ult: { name: 'High Income', fid: '2035-3', desc: 'For 6 seconds your whole side heals, hits harder and earns from every hit.', yes: 'For 10 seconds.' },
  },
  helia: {
    key: 'helia', name: 'Helia', role: 'Artillery', level: 'Medium', basic: 'shot', weight: 92, run: 10.0, air: 10.2, jumps: 3, reach: 1.0, dmg: 0.95,
    color: '#ff9d2e', ink: '#3a1d05', glow: '#ffe9c4', look: 'A tall, light satellite pilot in white ceramic, folding solar-panel wings, a small sun burning in the chest and a gold visor.',
    bio: 'Works remotely, from orbit.',
    lines: { pick: 'Signal acquired.', ko: 'Deorbited.', win: 'What a view.' },
    s1: { name: 'Demonstrator', fid: '2026-8', cd: 9, desc: 'Launches a satellite that shoots the nearest rival for 6 seconds.', yes: 'Its shots pass through everyone.' },
    s2: { name: 'One Megawatt', fid: '2039-4', cd: 8, desc: 'A blast of waste heat burns everyone in front and pushes them back.', yes: 'It is enormous, and throws you clear.' },
    s3: { name: 'Terawatt Drift', fid: '2034-2', cd: 14, desc: 'Fly freely for 2.5 seconds.', yes: 'For 4, dropping flares.' },
    ult: { name: 'Proto-Dyson', fid: 'horizon-orbital-compute-to-proto-dyson', desc: 'A beam of sunlight sweeps the stage ahead of you.', yes: 'It sweeps both ways.' },
  },
  placebo: {
    key: 'placebo', name: 'Placebo', role: 'Medic', level: 'Medium', basic: 'melee', weight: 98, run: 10.2, air: 9.2, jumps: 2, reach: 1.15, dmg: 0.94,
    color: '#ff6b8b', ink: '#3b0f1c', glow: '#ffd9e1', look: 'A capsule-shaped robot doctor, half coral and half cream like a pill, round spectacles, a syringe lance and a double-helix ribbon for a scarf.',
    bio: 'A robot doctor who works better than you would expect.',
    lines: { pick: 'This will not hurt a bit.', ko: 'Side effects include losing.', win: 'Clinically proven.' },
    s1: { name: 'First Approval', fid: '2030-4', cd: 8, desc: 'Throws a vial. Its cloud heals your side and poisons rivals.', yes: 'Both at double strength.' },
    s2: { name: 'Biodefence', fid: '2033-6', cd: 13, desc: "You and allies nearby shake off bad effects and can't be launched for 2 seconds.", yes: 'For 4 seconds.' },
    s3: { name: 'Paradigm Shift', fid: '2037-4', cd: 12, desc: 'Swaps places with the rival or ally ahead of you.', yes: 'A swapped rival is stunned.' },
    ult: { name: 'Cured', fid: '2037-1', desc: "Resets your whole side to 0% and brings back anyone who's out.", yes: 'And nobody can hurt them for 3 seconds.' },
  },
  clickbait: {
    key: 'clickbait', name: 'Clickbait', role: 'Trickster', level: 'Hard', basic: 'melee', weight: 100, run: 11.6, air: 10.0, jumps: 2, reach: 1.1, dmg: 1.12,
    color: '#ff4fd8', ink: '#2d0a2a', glow: '#ffd0f4', look: 'A wiry performer in hot pink with a phone screen for a head showing a changing emoji face, a megaphone, and notification bubbles popping around it.',
    bio: "You won't believe what it does next.",
    lines: { pick: 'You will not believe this fight.', ko: 'Unsubscribed.', win: 'Number seven will shock you.' },
    s1: { name: 'Targeted Influence', fid: '2033-3', cd: 9, desc: 'Fires a post nobody can ignore: whoever it hits walks to you.', yes: 'For longer, and it spreads.' },
    s2: { name: 'For You Feed', fid: '2033-4', cd: 12, desc: 'Vanish for 2.5 seconds, leaving a decoy that bursts when hit.', yes: 'Leaves two decoys.' },
    s3: { name: 'Lie Detector', fid: '2037-3', cd: 10, desc: 'Brace for a moment. If someone hits you, they are stunned and take the damage.', yes: 'Stuns everyone nearby.' },
    ult: { name: 'Superpersuasion', fid: '2035-4', desc: 'Turns nearby enemy agents to your side and charms rivals.', yes: 'Towers change sides too, for 6 seconds.' },
  },
};
export const HERO_KEYS = Object.keys(HEROES);

// ---------------------------------------------------------------- breakthrough cards: pick one of three each time your side
// reaches a new age. Rarity comes from the forecast's odds (rarityOf), so the long shots are the strongest.
// mod: numbers the simulation folds into the hero. x-values multiply, others add. `special` names a rule of its own.
export const CARDS = [
  { fid: '2026-2', name: 'Trillion-Dollar Round', desc: 'Your side gets 90 compute now.', mod: { now: 90 } },
  { fid: '2027-5', name: 'Grid Priority', desc: 'Your abilities recharge 12% faster.', mod: { xcd: 0.88 } },
  { fid: '2028-2', name: 'Expert Interviews', desc: 'Every different rival you hit makes you 3% stronger for good.', special: 'expert' },
  { fid: '2028-1', name: 'Supervisor', desc: 'Agents near you hit 60% harder.', special: 'supervisor' },
  { fid: '2028-3', name: 'Handful of Firms', desc: 'You hit 18% harder while no ally is near.', special: 'solo' },
  { fid: '2029-6', name: 'Volatility', desc: 'Your hits do anywhere from 70% to 155% damage.', special: 'volatile' },
  { fid: '2036-5', name: 'Shareholder', desc: 'Every hit you land earns 1 compute.', mod: { hit: 1 } },
  { fid: '2036-6', name: 'Community', desc: 'Allies near you heal 1.2% a second.', mod: { aura: 1.2 } },
  { fid: '2040-0', name: 'Automated Labour', desc: "Your side's towers and buildings repair themselves.", special: 'repair' },
  { fid: '2037-4', name: 'Paradigm Hopper', desc: 'One more jump in mid-air.', mod: { jump: 1 } },
  { fid: '2027-3', name: 'Redesigned Workforce', desc: 'You run 10% faster and hit 5% harder.', mod: { xspeed: 1.1, xdmg: 1.05 } },
  { fid: '2027-1', name: 'Ships Itself', desc: 'Everything you summon is 45% stronger.', mod: { xsummon: 1.45 } },
  { fid: '2030-5', name: 'Heavy Industry', desc: 'You are heavier and hit structures 35% harder.', mod: { weight: 14, xstruct: 1.35 } },
  { fid: '2031-5', name: 'Continual Learning', desc: 'Each knockout makes you 5% stronger. You lose half when knocked out.', special: 'learning' },
  { fid: '2031-2', name: 'Revenue Engine', desc: 'Finishing off agents pays double.', mod: { xlast: 2 } },
  { fid: '2035-5', name: 'Legal Person', desc: 'Once a minute, a knockout puts you back on stage instead.', special: 'secondwind' },
  { fid: '2035-6', name: 'Interpretability', desc: 'Every third ability you use is sure to come true.', special: 'insight' },
  { fid: '2037-0', name: 'Accelerated Science', desc: 'Your ultimate charges 40% faster.', mod: { xult: 1.4 } },
  { fid: '2037-5', name: 'Zero-Knowledge Proof', desc: '35% of shots pass straight through you.', special: 'phase' },
  { fid: '2038-0', name: 'Aligned', desc: 'You take 12% less damage and heal 0.6% a second.', mod: { xtaken: 0.88, regen: 0.6 } },
  { fid: '2039-0', name: 'Load-Bearing', desc: 'You are 15% harder to launch.', mod: { xkbin: 0.85 } },
  { fid: '2033-2', name: 'Shared Upside', desc: 'When you score a knockout, allies heal 20%.', special: 'shareko' },
  { fid: '2032-2', name: 'Fifty Percent Growth', desc: 'Your side earns 1.5 more compute a second.', mod: { income: 1.5 } },
  { fid: '2033-5', name: 'Doubling Time', desc: 'You get 5% stronger every 25 seconds.', special: 'doubling' },
  { fid: '2036-3', name: 'Hypergrowth', desc: 'You grow: bigger, heavier and 22% stronger.', mod: { xdmg: 1.22, weight: 22, scale: 1.3 } },
  { fid: '2034-3', name: 'Mutually Assured', desc: 'When you are knocked out, you take the area with you.', special: 'deathblast' },
  { fid: '2034-5', name: 'Treaty', desc: 'Every 12 seconds, the next hit on you does nothing.', special: 'treaty' },
  { fid: '2039-3', name: 'Seven Figures', desc: 'Your side gets 240 compute now.', mod: { now: 240 } },
  { fid: '2034-4', name: 'Flag of Convenience', desc: 'Falling in a pit bounces you back up, once every 20 seconds.', special: 'buoy' },
  { fid: '2032-4', name: 'Permit Auction', desc: 'Your ages and buildings cost 15% less.', special: 'permit' },
  { fid: '2029-3', name: 'Quiet Verification', desc: 'Dodges recharge twice as fast.', mod: { xdash: 0.5 } },
  { fid: '2040-4', name: 'Ruliad', desc: "Every ability you use also sets off a random hero's first ability.", special: 'ruliad' },
  { fid: 'horizon-whole-brain-emulation-and-uploading', name: 'Upload', desc: 'You come back from a knockout twice as fast and keep your ultimate.', special: 'upload' },
  { fid: 'horizon-kardashev-energy-scaling', name: 'Kardashev Two', desc: 'Your ultimate starts half full again after you use it.', special: 'kardashev' },
  { fid: 'horizon-transcension-hypothesis', name: 'Transcension', desc: 'You shrink: faster, higher and much harder to hit.', mod: { scale: 0.68, xspeed: 1.2, jump: 1, weight: -8 } },
];

// ---------------------------------------------------------------- the timeline: as the match clock passes each forecast's month,
// the Guide's odds decide whether it happens, for both sides at once. effect names a rule in the simulation.
export const EVENTS = [
  { fid: '2026-6', effect: 'fastcd', dur: 15, title: 'AGI ships', yes: 'Abilities recharge twice as fast.', no: 'Not this year.' },
  { fid: '2027-5', effect: 'brownout', dur: 12, title: 'The grid hits its limit', yes: 'Towers lose power.', no: 'The lights stay on.' },
  { fid: '2028-4', effect: 'buildout', dur: 0, title: 'Data centres outspend defence', yes: 'Both sides get 80 compute.', no: 'The boom stalls.' },
  { fid: '2028-5', effect: 'boss', dur: 0, title: 'Superintelligence emerges', yes: 'Win it over before they do.', no: 'Not yet. It may still come.' },
  { fid: '2028-0', effect: 'election', dur: 20, title: 'The AI election', yes: 'Whoever is behind earns double.', no: 'Nobody mentions AI.' },
  { fid: '2029-6', effect: 'shock', dur: 0, title: 'Market shock', yes: "Each side's compute jumps or crashes.", no: 'Markets stay calm.' },
  { fid: '2029-2', effect: 'pause', dur: 15, title: 'The great pause', yes: 'Agents and towers stop.', no: 'Nobody agrees to stop.' },
  { fid: '2030-0', effect: 'waves', dur: 0, title: 'AI runs AI research', yes: 'The next two waves are double the size.', no: 'Humans stay in the loop.' },
  { fid: '2030-1', effect: 'boss', dur: 0, title: 'Superintelligence, a second chance', yes: 'Win it over before they do.', no: 'Still not here.' },
  { fid: '2032-2', effect: 'boom', dur: 22, title: '50% growth', yes: 'Both sides earn double.', no: 'Growth stays ordinary.' },
  { fid: '2033-1', effect: 'dividend', dur: 0, title: "The first citizen's dividend", yes: 'Everyone heals, and both sides get 60 compute.', no: 'The bill fails.' },
  { fid: '2033-6', effect: 'biodefence', dur: 8, title: 'Biodefence is funded', yes: 'The outbreak is stopped before it starts.', no: 'An outbreak spreads. Everyone takes damage.' },
  { fid: '2034-3', effect: 'caps', dur: 0, title: 'Compute caps', yes: 'The richer side loses a third of its compute.', no: 'No cap. Keep spending.' },
  { fid: '2035-0', effect: 'boss', dur: 0, title: 'Superintelligence, the last chance', yes: 'Win it over before they do.', no: 'It never came.' },
  { fid: '2035-4', effect: 'swap', dur: 0, title: 'AI out-persuades everyone', yes: 'Every agent changes sides.', no: 'People still make up their own minds.' },
  { fid: '2036-1', effect: 'heavies', dur: 0, title: 'Robots can do almost anything', yes: 'Both sides get three heavy robots.', no: 'They still drop the dishes.' },
  { fid: '2037-1', effect: 'cures', dur: 0, title: 'The cures arrive', yes: 'Everyone goes back to 0%.', no: 'Still in trials.' },
  { fid: '2038-0', effect: 'repairs', dur: 0, title: 'Alignment becomes a science', yes: 'Towers and Cores are repaired.', no: 'Still more art than science.' },
  { fid: '2039-2', effect: 'ults', dur: 0, title: 'Institutions hand over the keys', yes: "Everyone's ultimate is ready.", no: 'People keep the final say.' },
  { fid: '2040-2', effect: 'longwait', dur: 30, title: 'No off switch', yes: 'Knockouts last twice as long.', no: 'The switch still works.' },
];
// After December 2040 the horizon closes in: Cores decay until somebody's future wins.

// ---------------------------------------------------------------- how it's told afterwards. The end of a match is a front page from the
// future it made: a headline (ENDINGS, by reason; for a war, [Managed won, Unpaused won]) and a sentence strung together from
// STORY's clauses, [it happened, it didn't].
export const ENDINGS = {
  core: ['The Accelerator falls silent', 'The Observatory goes dark'],
  wonder: ['Superintelligence arrives, and it listens', 'It builds itself now'],
  closing: ['Managed outlasts the horizon', 'Unpaused outlasts the horizon'],
  stocks: '{hero} is the last one standing',
  time: '{hero} is ahead when time runs out',
};
export const STORY = {
  '2026-6': ['AGI shipped', 'AGI missed its date'],
  '2027-5': ['the grid hit its limit', 'the lights stayed on'],
  '2028-4': ['data centres outspent defence', 'the data-centre boom stalled'],
  '2028-5': ['superintelligence arrived early', 'superintelligence kept everyone waiting'],
  '2028-0': ['AI decided an election', 'nobody voted on AI'],
  '2029-6': ['the markets lurched', 'the markets stayed calm'],
  '2029-2': ['the world agreed to pause', 'nobody agreed to pause'],
  '2030-0': ['AI took over AI research', 'humans stayed in the loop'],
  '2030-1': ['superintelligence arrived', 'superintelligence was late again'],
  '2032-2': ['growth hit 50%', 'growth stayed ordinary'],
  '2033-1': ['everyone got a dividend', 'the dividend bill failed'],
  '2033-6': ['an outbreak was stopped before it started', 'an outbreak got away'],
  '2034-3': ['compute was capped', 'nobody capped compute'],
  '2035-0': ['superintelligence arrived at last', 'superintelligence never came'],
  '2035-4': ['AI out-persuaded everyone', 'people made up their own minds'],
  '2036-1': ['robots could do almost anything', 'robots still dropped the dishes'],
  '2037-1': ['the cures arrived', 'the cures stayed in trials'],
  '2038-0': ['alignment became a science', 'alignment stayed an art'],
  '2039-2': ['the institutions handed over the keys', 'people kept the final say'],
  '2040-2': ['nobody could find the off switch', 'the off switch still worked'],
};

// ---------------------------------------------------------------- match rules (starting points; the simulation may tune them)
export const RULES = {
  war: { start: 2026.92, end: 2041, seconds: 360, compute: 60, income: 2, site: 1.6, lastHit: 4, ko: 40, tower: 90, waveEvery: 18,   coreHp: 1800, towerHp: 500,
      respawn: [3, 11], teamMax: 4 },
  brawl: { start: 2026.92, end: 2041, seconds: 180, stocks: 3, crateEvery: 11, respawn: [1.6, 1.6], max: 6 },
  call: { pay: 8, max: 60, ult: 0.6 }, // calling the next forecast right pays pay / the chance of the side you took, up to max (compute in a war, times ult for ultimate charge in a brawl)
};

// ---------------------------------------------------------------- maps. Units are about a metre; y is up; every surface is flat.
// blocks are solid ground (land on top, wall-stopped at the sides, ledges at the top corners); plats are one-way platforms you
// can jump up through and drop down from; lifts are platforms that move up and down. Leaving `bounds` is a knockout.
// War maps are mirrored around x = 0.
const mirror = list => [...list, ...list.map(o => ({ ...o, x0: -o.x1, x1: -o.x0 }))];
export const MAPS = {
  meridian: {
    key: 'meridian', mode: 'war', name: 'Meridian Line', theme: 'city', bounds: { l: -106, r: 106, b: -22, t: 31 }, view: 46,
    blocks: [...mirror([{ x0: -90, x1: -50, y: 0, depth: 9 }, { x0: -43, x1: -18.5, y: 0, depth: 7 }]), { x0: -11, x1: 11, y: 0, depth: 8 }],
    plats: [...mirror([{ x0: -72, x1: -60, y: 5 }, { x0: -52, x1: -41, y: 9.5 }, { x0: -36, x1: -25, y: 5 }, { x0: -22, x1: -10, y: 9.5 }]),
      { x0: -7, x1: 7, y: 5 }, { x0: -8, x1: 8, y: 15, id: 'horizon' }],
    lifts: [{ x0: -34, x1: -26, y: 11, dy: 3.2, period: 9 }, { x0: 26, x1: 34, y: 11, dy: 3.2, period: 9, phase: 0.5 }],
    cores: [{ team: 0, x: -82, y: 0 }, { team: 1, x: 82, y: 0 }],
    towers: [{ team: 0, x: -57, y: 0, tier: 1 }, { team: 0, x: -30, y: 0, tier: 0 }, { team: 1, x: 57, y: 0, tier: 1 }, { team: 1, x: 30, y: 0, tier: 0 }],
    pads: [{ team: 0, x: -74, y: 0, wonder: true }, { team: 0, x: -65, y: 0 }, { team: 0, x: -39, y: 0 },
      { team: 1, x: 74, y: 0, wonder: true }, { team: 1, x: 65, y: 0 }, { team: 1, x: 39, y: 0 }],
    sites: [{ id: 0, x: -46.5, y: 9.5, kind: 'solar', name: 'West grid' }, { id: 1, x: 0, y: 15, kind: 'orbital', name: 'The Horizon' }, { id: 2, x: 46.5, y: 9.5, kind: 'solar', name: 'East grid' }],
    spawns: [[{ x: -86, y: 1 }, { x: -80, y: 1 }, { x: -78, y: 1 }, { x: -88, y: 1 }], [{ x: 86, y: 1 }, { x: 80, y: 1 }, { x: 78, y: 1 }, { x: 88, y: 1 }]],
    boss: { x: 0, y: 21 },
  },
  rooftop: {
    key: 'rooftop', mode: 'brawl', name: 'Server Rooftop', theme: 'city', bounds: { l: -34, r: 34, b: -18, t: 30 }, view: 38,
    blocks: [{ x0: -16, x1: 16, y: 0, depth: 12 }],
    plats: [{ x0: -13, x1: -5, y: 4.6 }, { x0: 5, x1: 13, y: 4.6 }, { x0: -4.5, x1: 4.5, y: 9.2 }], lifts: [],
    spawns: [[{ x: -10, y: 1 }, { x: 10, y: 1 }, { x: -4, y: 1 }, { x: 4, y: 1 }, { x: -9, y: 6 }, { x: 9, y: 6 }]],
  },
  orbit: {
    key: 'orbit', mode: 'brawl', name: 'Orbital Deck', theme: 'orbit', bounds: { l: -37, r: 37, b: -18, t: 32 }, view: 40, gravity: 0.82,
    blocks: [{ x0: -19, x1: -5, y: 0, depth: 5 }, { x0: 5, x1: 19, y: 0, depth: 5 }],
    plats: [{ x0: -4, x1: 4, y: 5.4 }], lifts: [{ x0: -16, x1: -9, y: 7.4, dy: 2.4, period: 8 }, { x0: 9, x1: 16, y: 7.4, dy: 2.4, period: 8, phase: 0.5 }],
    spawns: [[{ x: -14, y: 1 }, { x: 14, y: 1 }, { x: -8, y: 1 }, { x: 8, y: 1 }, { x: -12, y: 9 }, { x: 12, y: 9 }]],
  },
  reef: {
    key: 'reef', mode: 'brawl', name: 'Reef Data Centre', theme: 'reef', bounds: { l: -38, r: 38, b: -18, t: 31 }, view: 40, gravity: 0.92,
    blocks: [{ x0: -21, x1: 21, y: 0, depth: 9 }],
    plats: [{ x0: -19, x1: -11, y: 5 }, { x0: 11, x1: 19, y: 5 }], lifts: [{ x0: -5, x1: 5, y: 7.5, dy: 3.4, period: 7 }],
    spawns: [[{ x: -14, y: 1 }, { x: 14, y: 1 }, { x: -5, y: 1 }, { x: 5, y: 1 }, { x: -15, y: 6 }, { x: 15, y: 6 }]],
  },
};

// ---------------------------------------------------------------- call signs for online play, so strangers' names need no moderating
export const CALLSIGNS = {
  a: ['Quantum', 'Lunar', 'Solar', 'Turbo', 'Cosmic', 'Neon', 'Velvet', 'Rapid', 'Silent', 'Golden', 'Atomic', 'Mellow', 'Electric', 'Frosty', 'Brave', 'Lucky', 'Hyper', 'Gentle', 'Rogue', 'Radiant'],
  b: ['Otter', 'Falcon', 'Quokka', 'Comet', 'Panda', 'Wombat', 'Lynx', 'Magpie', 'Gecko', 'Badger', 'Heron', 'Mantis', 'Puffin', 'Tiger', 'Koala', 'Raven', 'Walrus', 'Bilby', 'Marlin', 'Fox'],
};

// ---------------------------------------------------------------- odds
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Every forecast id the game uses. */
export const USED_FIDS = [...new Set([
  ...HERO_KEYS.flatMap(k => ['s1', 's2', 's3', 'ult'].map(s => HEROES[k][s].fid)), ...CARDS.map(c => c.fid), ...EVENTS.map(e => e.fid),
  ...Object.values(BUILDINGS).map(b => b.fid)])];

/**
 * Fold the site's live data into { fid: { p, odds, when, at, text, settled } }. p is the chance (0-1) it comes true in the game;
 * odds is the Guide's own figure. predictions = daily/data/predictions.json; scorecard = daily/data/scorecard.json (either may be
 * missing); fallback = the snapshot in odds-fallback.js, used for any forecast the live file no longer has.
 */
export function buildOdds(predictions, scorecard, fallback = {}) {
  const live = new Map(((predictions && predictions.items) || []).map(p => [p.id, p]));
  const due = new Map(((scorecard && scorecard.due) || []).map(d => [d.id, d.verdict]));
  const out = {};
  for (const fid of USED_FIDS) {
    const p = live.get(fid);
    const o = p ? { p: (p.kind === 'horizon' ? p.cond : p.prob) / 100, when: p.m && p.kind !== 'horizon' ? `${MON[p.m - 1]} ${p.year}` : `~${p.year}`,
      at: p.year + ((p.m || 6) - 0.5) / 12, text: p.t } : { p: 0.5, when: '', at: 2035, text: '', ...(fallback[fid] || {}) };
    if (!(o.p >= 0 && o.p <= 1)) o.p = 0.5;
    const v = due.get(fid);
    o.settled = v === 'right' || v === 'wrong' || v === 'partly' ? v : null;
    o.odds = o.p;
    if (o.settled) o.p = { right: 1, partly: 0.5, wrong: 0 }[o.settled];
    out[fid] = o;
  }
  return out;
}

export const RARITY = [
  { key: 'likely', name: 'Likely', min: 0.7, color: '#c9d2d9' },
  { key: 'tossup', name: 'Toss-up', min: 0.4, color: '#4cc9f0' },
  { key: 'longshot', name: 'Long shot', min: 0.15, color: '#d38bff' },
  { key: 'wildcard', name: 'Wildcard', min: 0, color: '#ffb02e' },
];
/** A card's rarity, from the Guide's odds (a horizon is always a wildcard). */
export const rarityOf = (fid, odds) => (fid.startsWith('horizon') ? 3 : RARITY.findIndex(r => ((odds[fid] || {}).odds ?? 0.5) >= r.min));
