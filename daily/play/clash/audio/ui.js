// The interface: small wooden things, dry and quick. Nothing beeps.
export const UI = {
  'ui move': [-9.7, 9, v => v.hit('wood', 1.3, 1.4, 0, 0.035)],
  'ui pick': [-6, 9, v => v.hit('block', 1.25, 1, 0, 0.08).hit('wood', 1.15, 1, 0.045, 0.06)],
  'ui back': [-6.2, 9, v => v.hit('wood', 0.95, 1, 0, 0.06).hit('block', 1, 1, 0.045, 0.08)],
  'ui go': [-3.5, 9, v => v.hit('block', 0.8, 1.2).hit('kick', 1.3, 0.6).run('bar', [0, 2], 0.05, 0.8, 0.05, 0.4)],
  'ui type': [-11.4, 9, v => v.hit('flap' + (Math.random() * 3 | 0), 1.1, 1.2)],
  'ui no': [-7, 9, v => v.hit('block', 0.66, 1, 0, 0.09).hit('block', 0.62, 1, 0.09, 0.1)],
  'ui join': [-2, 9, v => v.hit('block', 1.1, 0.6).run('bar', [2, 3], 0.08, 0.8, 0.02, 0.35)],
  'ui tick': [-10.3, 9, v => v.hit('wood', 1.6, 1.3, 0, 0.025)],
};
