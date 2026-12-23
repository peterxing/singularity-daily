// The tune, as data. It's in D minor and leans towards F major. A step is a sixteenth of a bar.
// A chord is [root, semitones to its third], the root being the midi note nearest D4 (62).
export const CHORDS = { Dm: [62, 3], Bb: [58, 4], F: [65, 4], C: [60, 4], Gm: [55, 3], Am: [57, 3], Em: [64, 3] };
// How the pad spreads each one: wide, and so that hands hardly move from one to the next.
export const PADS = {
  Dm: [53, 60, 64, 69], Bb: [53, 62, 65, 69], F: [53, 60, 67, 69], C: [52, 62, 64, 67], Gm: [53, 62, 65, 70], Am: [52, 60, 64, 69],
  Em: [52, 59, 62, 67],
};
// The rungs an arpeggio climbs, in semitones: root, second, fifth, octave, ninth, tenth, twelfth... The motif is rungs 2 3 4 6.
export const rungs = third => [0, 2, 7, 12, 14, 12 + third, 19, 24, 26, 24 + third];
export const BASS = { 0: 0, 5: -5, 7: 7, o: 12 };

/** 'note:steps note:steps ...', a nought being a rest, into a list of what starts on each step. */
const tune = s => {
  const out = [];
  let at = 0;
  for (const [note, steps] of s.split(' ').map(x => x.split(':').map(Number))) {
    if (note) out[at] = [note, steps];
    at += steps;
  }
  return out;
};
const section = (chords, lead) => ({ chords: chords.split(' '), lead: tune(lead) });
// Eight bars each: the chords, and the lead, which sings the motif over each of them, and answers it.
export const SECTIONS = {
  a: section('Dm Dm Bb Bb F F C C', '69:2 74:2 76:4 81:12 79:2 77:2 76:4 74:4 65:2 70:2 72:4 77:12 74:4 72:4 69:4 '
    + '72:2 77:2 79:4 81:12 79:2 77:2 72:8 67:2 72:2 74:4 79:12 76:4 74:4 72:4'),
  b: section('Gm Gm Dm Dm Bb Bb C C', '62:2 67:2 69:4 74:16 72:4 70:4 69:12 65:4 69:8 74:4 76:4 '
    + '77:8 74:8 70:8 72:4 74:4 76:8 79:12 76:4 74:4 72:4'),
  c: section('Bb C Dm Dm Bb C F F', '65:2 70:2 72:4 77:8 67:2 72:2 74:4 79:8 69:2 74:2 76:4 81:20 79:4 '
    + '77:6 74:2 70:8 79:6 76:2 72:8 81:16 79:8 77:4 76:4'),
  climb: section('Dm Em F Gm Am Bb C C', '0:128'),
  home: section('Bb C F F Dm Bb C F', '0:32 60:2 65:2 67:4 72:16 0:40 67:2 72:2 74:4 76:8 77:16'),
};
export const ORDER = ['a', 'b', 'a', 'c'];

// Drums: x loud, o soft. By age: Agents, AGI, Robots, Superintelligence; then the half-time of a visit from the last of those.
export const DRUMS = {
  kick: [['x.....x...x.....', 'x.....x...x...o.'], ['x.....x...x.....', 'x..o..x...x.....'], ['x...x...x...x...', 'x...x...x...x.o.'],
    ['x...x...x...x...', 'x...x...x..ox...'], ['x.....x.........', 'x.....x.......o.']],
  hat: [['..x...x...x...x.', '..x...x..ox..ox.'], ['..x.o.x.o.x.o.x.', 'o.x.o.xoo.x.o.x.'], ['x.xox.xox.xox.xo', 'xoxox.xoxoxox.xo'],
    ['xoxoxoxoxoxoxoxo', 'x.xoxox.x.xoxoxo'], ['x...o...x...o...', 'x...o...x..oo...']],
  open: [[''], [''], ['', '......x.........'], ['..x...x...x...x.'], ['']],
  clap: [[''], ['....x.......x...', '....x.......x..o'], ['....x.......x...', '....x..o....x...'], ['....x.......x...', '....x.......x.o.'],
    ['........x.......']],
  metal: [[''], [''], ['x..o..x....x..o.', '..x..o..x..o..x.'], ['..x..o..x..o..x.', 'x..o..x....x..o.'], ['x.....o.....x...']],
};
// What each eighth bar ends with, for its last half.
export const FILLS = [['tom', 'x.x.xx.x'], ['snare', 'x..x.xxx'], ['tom', 'x..x.x.x'], ['clap', 'x...x.xx']];
export const BASSLINES = [
  ['0..0..0.0..0..7.', '0..0..0.0..o..7.'], ['0..0..o.0..0.7.o', '0..0..0.0.o0..7.'], ['0.0.o.0.0.0o.0.7', '0.0o.0.00.0o.7.o'],
  ['0.0oo.0.0.0oo.75', '0.0o.0.00.0o.7.o'], ['0.......0.....5.', '0.......0.....7.'],
];
export const ARPS = [['2.34.6.4.3.42.3.', '3.6.4.6.3.5.4.2.'], ['2346234623452345', '6432643254325432', '2346432623465432']];
export const CALM = ['2...3...4...6...', '3...4...6...4...', '6...4...3...2...'];
