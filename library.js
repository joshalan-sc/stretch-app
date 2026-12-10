import { moves } from './routines.js';

export const areas = ['All', 'Legs', 'Hamstrings', 'Ankles', 'Hips', 'Back', 'Chest', 'Shoulders', 'Arms & wrists', 'Head & neck', 'Strength'];

const groups = {
  reach: ['Shoulders', 'Back'],
  side: ['Back', 'Shoulders'],
  chest: ['Chest', 'Shoulders'],
  calf: ['Legs', 'Ankles'],
  neck: ['Head & neck'],
  shoulder: ['Shoulders'],
  wrist: ['Arms & wrists'],
  fold: ['Legs', 'Hamstrings', 'Hips'],
  wide: ['Legs', 'Hips'],
  knees: ['Back', 'Hips'],
  twist: ['Back', 'Hips'],
  rest: ['Back', 'Shoulders'],
  knee: ['Hips', 'Back'],
  figure: ['Hips', 'Legs'],
  hamstring: ['Legs', 'Hamstrings'],
  butterfly: ['Hips', 'Legs'],
};

const extras = [
  ['anklePumps', 'Ankle pumps', 'lying', 'Rest your legs on the floor. Point your toes away, then draw them back toward you.', ['Ankles', 'Legs'], 'Mobility'],
  ['ankleCircles', 'Ankle circles', 'lying', 'With your heel lightly supported by the floor, trace a small circle with your toes. Reverse direction and repeat on the other foot.', ['Ankles'], 'Mobility'],
  ['bentCalf', 'Bent-knee calf stretch', 'standing', 'Take a short staggered stance. Bend both knees slightly and keep your back heel down. Swap feet.', ['Legs', 'Ankles'], 'Stretch'],
  ['heelHinge', 'Heel-forward hamstring stretch', 'standing', 'Set one heel forward with toes up. Soften your back knee and hinge forward at the hips. Swap feet.', ['Legs', 'Hamstrings'], 'Stretch'],
  ['headTurn', 'Gentle head turn', 'standing', 'Keep your shoulders facing ahead. Slowly look toward one shoulder, return to center, then try the other side.', ['Head & neck'], 'Mobility'],
  ['upwardSalute', 'Upward salute', 'standing', 'Stand tall and sweep your arms out and up, palms facing inward. Keep your shoulders relaxed.', ['Shoulders', 'Chest'], 'Yoga pose'],
  ['frontPlank', 'Forearm plank', 'floor', 'Set your elbows under your shoulders. Keep a straight line from head to heels and breathe steadily.', ['Strength'], 'Strength'],
  ['kneelingPlank', 'Knee plank', 'floor', 'Rest on your forearms and knees. Lift your hips until your shoulders, hips, and knees line up.', ['Strength'], 'Strength'],
  ['sidePlank', 'Knee side plank', 'floor', 'Lie on the indicated side with bent knees and your elbow under your shoulder. Lift your hips.', ['Strength'], 'Strength', true],
  ['bridgeHold', 'Glute bridge hold', 'floor', 'Lie on your back with knees bent and feet flat. Lift your hips and keep your ribs relaxed as you breathe.', ['Strength', 'Hips'], 'Strength'],
];

export const stretches = [
  ...Object.entries(groups).map(([pose, tags]) => {
    const [name, position, cue, paired] = moves[pose];
    return { pose, name, position, cue, side: paired ? 'Left' : '', tags, type: 'Stretch' };
  }),
  ...extras.map(([pose, name, position, cue, tags, type, paired]) => ({
    pose, name, position, cue, tags, type, side: paired ? 'Left' : '',
  })),
];

export function stretchesFor(area) {
  return area === 'All' ? stretches : stretches.filter(stretch => stretch.tags.includes(area));
}
