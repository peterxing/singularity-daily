// What the game's sounds are made of. Each thing: [how long, c => shape it, { f: its pitch in hertz if it has one, wide: stereo, loop:
// goes round and round, sr: a lower sample rate, for things with nothing up high }]. c is a lump of clay: see clay.js, and its units.
const { sin, PI, random: rnd } = Math, DULL = { sr: 24000 };
const saw = p => 1 - (p / PI) % 2;
/** Harmonics of f that die faster the higher they are: a plucked string, or a synth with its filter closing. */
const plucked = (f, n, g, t60) => Array.from({ length: n }, (_, i) => [f * (i + 1), t60(i + 1), g(i + 1)]);
/** One turn of a steady wave, from the levels of its harmonics. */
const wave = levels => [8, c => c.ring(levels.map((g, i) => [125 * (i + 1), Infinity, g])), { f: 125, loop: true, sr: 48000 }];
const metal = t60 => c => c.ring([3380, 4610, 5290, 6270, 7480].map(f => [f, t60 * 0.8, 14])).burst(100, t60, 8200, { q: 0.8 })
  .filter('low', 9500);
const flap = k => [45, c => c.ring([[392, 34, 70], [1130, 22, 80], [2210, 15, 55], [3480, 10, 35]], k)
  .burst(110, 11, 2700 * k, { q: 0.5 })];

export const THINGS = {
  // The interface's first, because it's wanted first. No two split-flaps are quite alike.
  wood: [75, c => c.ring([[830, 60, 100], [1370, 42, 50], [2390, 24, 28], [3780, 12, 12]]).burst(50, 6, 2500)],
  block: [120, c => c.ring([[330, 100, 100], [842, 55, 50], [1610, 30, 22]]).burst(60, 8, 1500)],
  bar: [560, c => c.ring([[440, 500, 100], [1751, 120, 30], [4290, 35, 12]]).burst(35, 8, 1400), { f: 440 }],
  flap0: flap(1), flap1: flap(1.13), flap2: flap(0.9),

  // Notes.
  bell: [1600, c => c.ring([[440, 1100, 30], [880, 1500, 100], [1760, 900, 42], [2646, 500, 20], [3702, 300, 14], [4770, 180, 8]]),
    { f: 880 }],
  keys: [1800, c => c.ring([[220, 1700, 100], [220.7, 1600, 50], [440, 1000, 24], [660, 600, 12], [1562, 140, 12], [3130, 60, 5]]),
    { f: 220, ...DULL }],
  bass: [1100, c => c.ring(plucked(73.42, 24, i => i ** -0.8 * (i > 1 && i < 9 ? 130 : 80), i => 1500 / (0.65 + 0.35 * i))).drive(1.2),
    { f: 73.42, ...DULL }],
  pad: [2000, c => { // whole numbers of turns in two seconds, so it has no seam
    for (let h = 1; h < 11; h++) c.ring([-0.5, 0, 0.5].map(d => [h * (220 + d), Infinity, h ** -1.35 / (1 + (h / 6) ** 2), rnd() * 6.283]));
  }, { f: 220, wide: true, sr: 12000, loop: true }],
  pluck: [1000, c => c.ring(plucked(220, 16, i => i ** -1.15 * (i % 2 ? 100 : 55), i => 1000 / (0.45 + 0.55 * i))), { f: 220, ...DULL }],
  sine: wave([1]), soft: wave([1, 0, 0.12, 0, 0.05]), voice: wave([1, 0.34, 0.3, 0.1, 0.13, 0.03, 0.05]),
  saw: wave(Array.from({ length: 28 }, (_, i) => 1 / (i + 1))), reed: wave([0.5, 0.1, 1, 0.1, 0.8, 0.1, 0.5, 0, 0.3, 0, 0.2]),

  // The drum machine.
  kick: [310, c => c.tone(100, 280, [152, 82, 50], { glide: 60 }).drive(1.6).burst(40, 6, 2200)],
  thump: [470, c => c.tone(100, 420, [158, 80, 48], { glide: 65 }).drive(2).burst(50, 8, 1800)],
  snare: [200, c => c.tone(70, 120, [260, 180], { glide: 30 }).burst(110, 170, 1900, { q: 0.5 }).burst(40, 90, 4200, { type: 'high' })],
  clap: [240, c => [0, 11, 21, 31].forEach((at, i) => c.burst(i < 3 ? 80 : 100, i < 3 ? 18 : 190, 1350, { at, q: 1.1 }))],
  hat: [60, metal(50)],
  open: [400, metal(360)],
  shaker: [90, c => c.burst(100, 70, 5600, { a: 12 })],
  tom: [400, c => c.tone(100, 360, [190, 98], { glide: 90 }).burst(30, 20, 900)],
  crash: [1600, c => c.burst(100, 1500, [7600, 4800], { q: 0.5, a: 2 }).ring([[2960, 1100, 8], [4170, 900, 8], [5310, 800, 6]])],

  // Blows.
  click: [16, c => c.ring([[1700, 8, 50], [3300, 5, 30]]).burst(100, 7, 2600)],
  body: [300, c => c.tone(100, 260, [235, 122, 100], { glide: 75 }).drive(1.7)],
  sub: [560, c => c.tone(100, 500, [118, 58, 40], { glide: 200, a: 2 }).drive(1.5)],
  smack: [130, c => c.burst(100, 100, [5200, 1500, 420], { type: 'low', glide: 70 }).burst(80, 70, 980, { q: 1.8 }).drive(1.6)],
  knock: [110, c => c.ring([[372, 85, 100], [655, 55, 60], [1180, 34, 40], [1910, 20, 25]]).burst(70, 7, 1800)],
  crack: [150, c => {
    [0, 4.3, 9.7].forEach((at, i) => c.burst(100 - i * 24, 18, 1500, { at, type: 'high' }));
    c.burst(55, 120, [3200, 1400], { q: 0.8 }).drive(1.5);
  }],
  slice: [260, c => c.burst(100, 150, [7600, 3800, 2300], { q: 0.9, a: 3, glide: 120 }).burst(80, 20, 5200, { type: 'high' })
    .ring([[2870, 200, 5], [4390, 240, 9], [4460, 200, 6], [6130, 150, 7], [8320, 100, 4]])],
  zap: [120, c => c.tone(100, 100, [3600, 900, 330, 240], { glide: 60, wave: p => sin(p) + 0.35 * sin(3 * p) })
    .burst(60, 20, 2600, { type: 'high' })],
  whoomp: [400, c => c.burst(100, 340, [320, 2600, 700, 220], { type: 'low', q: 0.8, a: 12, glide: 240 })
    .tone(35, 300, [70, 128, 72], { a: 10, glide: 200 }).drive(1.5)],
  sizzle: [520, c => c.sparks(500, 1500).filter('band', 3300, 0.5)],
  thunk: [240, c => c.tone(100, 210, [178, 92, 62], { glide: 80 }).burst(150, 100, [1300, 380, 190], { type: 'low' })
    .burst(70, 20, 2100, { q: 0.5 }).burst(35, 30, 1200, { at: 13, q: 0.6 }).drive(1.5)],
  splat: [150, c => c.burst(160, 130, [520, 1650, 760], { q: 3.4, a: 3, glide: 90 })
    .tone(50, 60, [310, 210, 820], { glide: 85, a: 3, h: 40 }).burst(50, 30, 1500, { type: 'low' })],
  static: [310, c => {
    let on = 1, left = 0;
    c.burst(100, 280, [3400, 1900], { q: 0.9 }).tone(30, 140, [1240, 310]).tone(30, 140, [1316, 329]).each(x => {
      if (--left < 0) { // on and off, for a few thousandths of a second at a time
        on = on > 0.5 ? 0.06 : 1;
        left = (2 + 8 * rnd()) * c.ms;
      }
      return x * on;
    });
  }],
  honk: [200, c => {
    for (const f of [233, 311, 466]) c.tone(40, 120, [f * 0.9, f * 1.04, f * 0.94], { glide: 130, a: 3, h: 50, wave: saw });
    c.filter('band', 1050, 0.9).drive(4).filter('low', 3000).filter('high', 120);
  }],

  // Things you could pick up.
  tin: [150, c => c.ring([[415, 130, 90], [738, 110, 70], [752, 100, 40], [1240, 85, 80], [2060, 60, 50], [3190, 45, 35], [4530, 30, 20]])
    .burst(80, 8, 3000)],
  clank: [390, c => c.ring([[505, 340, 60], [1394, 300, 100], [1407, 280, 50], [2727, 200, 50], [4510, 120, 25]]).burst(70, 7, 3200)],
  coin: [480, c => c.ring([[2090, 420, 70], [3610, 400, 100], [3634, 360, 50], [4880, 300, 60], [7940, 160, 25]]).burst(50, 4, 4200)],
  glass: [650, c => c.ring([[1040, 600, 60], [2412, 500, 100], [2425, 450, 40], [4390, 300, 50], [6780, 180, 20]]).burst(40, 4, 4000),
    { f: 1040 }],
  shield: [230, c => c.ring([[372, 50, 80], [587, 200, 100], [1213, 170, 50], [1226, 150, 30], [1990, 120, 35], [3310, 70, 20]])
    .burst(80, 8, 2400)],

  // Air.
  swish: [220, c => c.burst(100, 150, [420, 1900, 2300, 800], { q: 1.3, a: 50, glide: 170 })],
  puff: [180, c => c.burst(100, 150, [900, 2600, 1500], { a: 8, glide: 120 })],
  gasp: [270, c => c.burst(100, 30, [500, 3600], { q: 0.8, a: 230, glide: 240 })],
  gust: [2000, c => c.burst(100, 400, [320, 4200], { q: 1.4, a: 1500, glide: 1700 }), DULL],
  sink: [1100, c => c.burst(100, 1000, [5200, 420], { q: 1.4, a: 50 }), DULL],
  flyoff: [900, c => c.tone(50, 750, [560, 1380, 1290, 1040, 830], { glide: 800, a: 20, h: 60, wave: p => sin(p + 0.9 * sin(p * 0.0085)) })
    .burst(110, 600, [700, 2100, 1500, 800], { q: 1.4, a: 30, glide: 700 }), DULL],
  falling: [700, c => c.tone(60, 300, [1500, 1250, 480], { glide: 600, a: 50, h: 300 }).burst(80, 600, [1900, 700], { q: 2, a: 80 }), DULL],
  boot: [150, c => c.burst(100, 90, [900, 260], { type: 'low' }).tone(90, 130, [150, 74], { glide: 50 })],
  spring: [150, c => c.tone(100, 100, [190, 400, 450], { a: 4, h: 20, wave: p => sin(p) + 0.2 * sin(2 * p) }).burst(25, 50, 1100)],
  pop: [160, c => c.tone(100, 50, [170, 420, 1000], { glide: 28 }).burst(70, 20, 1700)
    .ring([[620, 70, 22], [1130, 60, 25], [2380, 40, 20]], 1, 30).ring([[620, 60, 14], [1130, 50, 16], [2380, 35, 12]], 1.13, 75)],
  bolt: [220, c => c.tone(100, 190, [620, 190, 92], { wave: p => sin(p + 1.4 * sin(p * 1.5)) }).burst(70, 80, [3000, 700])],

  // Size.
  blast: [1300, c => c.burst(100, 1150, [7000, 2200, 700, 240, 120], { type: 'low', q: 0.6, a: 1, glide: 800 }).drive(1.8), DULL],
  rubble: [1500, c => {
    for (let i = 0; i < 34; i++) {
      const x = rnd() ** 1.7, g = (108 - 86 * x) * (0.2 + rnd() ** 2);
      c.ring([[330, 60, g], [842, 40, 0.6 * g], [1610, 25, 0.4 * g], [2700, 20, 0.25 * g]], 0.5 + rnd() * 1.4, 30 + 1200 * x);
    }
    c.burst(60, 1200, [1800, 300], { type: 'low', a: 30 });
  }, DULL],
  room: [330, c => { // a small one: a few early reflections and a third of a second of tail
    c.burst(50, 360, [5200, 700], { type: 'low', a: 12 });
    for (let i = 0; i < 5; i++) c.d[Math.round((6 + i * 6.8 + rnd() * 3) * c.ms)] += (0.7 - i * 0.12) * (rnd() < 0.5 ? -1 : 1);
    c.filter('low', 4200);
  }, { wide: true }],
  crowd: [2200, c => { // people, a long way off, all breathing in at once
    for (let i = 0; i < 6; i++) {
      const f = 150 * 2.4 ** ((i + rnd()) / 6), a = 250 + 200 * rnd();
      c.tone(14, 1700, [f * 0.86, f * 1.12, f * 1.02, f * 0.8], { glide: 2200, a, h: 300, at: rnd() * 250, wave: saw });
    }
    c.burst(90, 1700, 5000, { type: 'low', a: 400 }).bands([[640, 3, 1], [1080, 4, 0.7], [2500, 4, 0.3]]);
  }, { wide: true, sr: 12000 }],
};
