// Each move sets its pose, position, and one form cue. Paired moves do both sides.
export const moves = {
  reach: ['Overhead reach', 'standing', 'Reach up and keep your ribs relaxed.'],
  side: ['Side reach', 'standing', 'Reach up and arc gently to the indicated side.', true],
  chest: ['Open chest', 'standing', 'Turn your palms forward and gently widen your chest.'],
  calf: ['Calf stretch', 'standing', 'Keep the indicated heel down behind you.', true],
  neck: ['Neck tilt', 'standing', 'Tip your ear toward the indicated shoulder.', true],
  shoulder: ['Cross-body shoulder', 'standing', 'Draw the indicated arm across your chest.', true],
  wrist: ['Wrist stretch', 'standing', 'With the palm up, ease the indicated fingers down.', true],
  fold: ['Supported hip hinge', 'standing', 'Rest your hands on your thighs and send your hips back.'],
  wide: ['Side weight shift', 'standing', 'Bend the indicated knee and keep the other leg long.', true],
  knees: ['Knees to chest', 'lying', 'Draw both knees in and let your shoulders rest.'],
  twist: ['Bent-knee twist', 'lying', 'Let both knees fall toward the indicated side.', true],
  rest: ['Long body reach', 'lying', 'Reach away through your heels and hands.'],
  knee: ['Single knee hug', 'lying', 'Hug the indicated knee in and rest your other foot down.', true],
  figure: ['Figure four', 'lying', 'Cross the indicated ankle over the other thigh. Keep that foot flexed.', true],
  hamstring: ['Back-of-thigh stretch', 'lying', 'Hold behind the indicated thigh and gently lengthen the leg.', true],
  butterfly: ['Lying butterfly', 'lying', 'Bring your soles together and let your knees open comfortably.'],
};

const presets = [
  { name: 'Wake Up', minutes: 5, sequence: ['reach', ['side', 25], 'calf', 'knees', 'twist', 'rest'] },
  { name: 'Full Body', minutes: 10, sequence: ['neck', 'shoulder', 'side', 'calf', 'knee', 'figure', 'hamstring', 'twist', ['rest', 40]] },
  { name: 'Full Body', minutes: 15, sequence: ['neck', 'reach', 'side', 'shoulder', 'wrist', 'chest', 'fold', 'wide', 'calf', 'knee', 'figure', 'hamstring', 'twist', 'knees', 'butterfly', ['rest', 25]] },
];

export const changeSeconds = 5;

export function holdSteps(seconds, choice = '', prepare = false) {
  const hold = side => ({ kind: 'hold', seconds, side });
  const ready = prepare ? [{ kind: 'change', name: 'Get ready', seconds: changeSeconds, side: choice === 'Both' ? 'Left' : choice }] : [];
  if (choice !== 'Both') return [...ready, hold(choice)];
  return [...ready, hold('Left'), { kind: 'change', name: 'Switch sides', seconds: changeSeconds, side: 'Right' }, hold('Right')];
}

export function sideCue(cue, side) {
  return side ? cue.replace('the indicated', 'your ' + side.toLowerCase()) : cue;
}

export function buildRoutine({ name, minutes, sequence }, catalog = moves) {
  const holds = sequence.flatMap(entry => {
    const [pose, seconds = 30] = Array.isArray(entry) ? entry : [entry];
    const [name, position, cue, paired] = catalog[pose];
    return (paired ? ['Left', 'Right'] : ['']).map(side => ({
      kind: 'hold', pose, position, name, side, cue, seconds,
    }));
  });
  const steps = holds.flatMap((hold, index) => {
    if (!index) return [{ ...hold, exerciseName: hold.name, kind: 'change', name: 'Get ready', seconds: changeSeconds }, hold];
    const previous = holds[index - 1];
    const name = previous.pose === hold.pose && previous.side === 'Left' && hold.side === 'Right' ? 'Switch sides'
      : previous.position === 'standing' && hold.position !== 'standing' ? 'Move to the floor'
      : previous.position !== 'standing' && hold.position === 'standing' ? 'Stand up' : 'Get ready';
    return [{ ...hold, exerciseName: hold.name, kind: 'change', name, seconds: changeSeconds }, hold];
  });
  return { name, minutes, sequence, holds, steps };
}

export const routines = presets.map(preset => buildRoutine(preset));
