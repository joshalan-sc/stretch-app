// [ID, name, body area, equipment, form cue, measurement]
const entries = [
  ['pushup', 'Push-up', 'Chest & triceps', 'Bodyweight', 'Keep your body long and lower your chest between your hands.'],
  ['kneePushup', 'Knee push-up', 'Chest & triceps', 'Bodyweight', 'Keep shoulders, hips, and knees in line as you bend your elbows.'],
  ['inclinePushup', 'Hands-elevated push-up', 'Chest & triceps', 'Bodyweight + sturdy support', 'Place your hands on a stable elevated surface. Keep your body in line as you lower your chest.'],
  ['declinePushup', 'Feet-elevated push-up', 'Chest & triceps', 'Bodyweight + sturdy support', 'Rest your feet on a stable low surface and keep your hips level as you lower.'],
  ['floorPress', 'Dumbbell floor press', 'Chest & triceps', 'Dumbbells', 'Lower until your upper arms touch the floor lightly, then press up.'],
  ['benchPress', 'Dumbbell bench press', 'Chest & triceps', 'Dumbbells + bench', 'Plant your feet and lower the dumbbells with control before pressing up.'],
  ['triceps', 'Overhead triceps extension', 'Chest & triceps', 'Dumbbells', 'Hold one dumbbell securely and bend your elbows without flaring your ribs.'],
  ['snowAngel', 'Prone reverse snow angel', 'Back & biceps', 'Bodyweight', 'Lie face down and sweep your arms from your sides toward overhead.'],
  ['row', 'One-arm dumbbell row', 'Back & biceps', 'Dumbbells', 'Brace your free hand on your thigh and draw your elbow toward your hip.'],
  ['bandRow', 'One-arm resistance band row', 'Back & biceps', 'Resistance band', 'Pin the band under your front foot, hinge at your hips, and draw your elbow back.'],
  ['curl', 'Dumbbell curl', 'Back & biceps', 'Dumbbells', 'Keep your elbows near your sides and lower the weights slowly.'],
  ['hammerCurl', 'Hammer curl', 'Back & biceps', 'Dumbbells', 'Keep your palms facing inward and avoid swinging your body.'],
  ['pike', 'Pike push-up', 'Shoulders', 'Bodyweight', 'Lift your hips and bend your elbows to lower your head toward the floor.'],
  ['taps', 'Shoulder taps', 'Shoulders', 'Bodyweight', 'From a high plank, tap one shoulder while keeping your hips steady.'],
  ['overheadPress', 'Dumbbell overhead press', 'Shoulders', 'Dumbbells', 'Press the weights overhead while keeping your ribs over your hips.'],
  ['lateralRaise', 'Dumbbell lateral raise', 'Shoulders', 'Dumbbells', 'Lift your arms out to shoulder height with a soft bend at the elbows.'],
  ['reverseFly', 'Dumbbell reverse fly', 'Shoulders', 'Dumbbells', 'Hinge at the hips and raise your arms out with a soft bend at the elbows.'],
  ['squat', 'Squat', 'Quads & glutes', 'Bodyweight', 'Sit between your hips and let your knees follow your toes.'],
  ['lunge', 'Reverse lunge', 'Quads & glutes', 'Bodyweight', 'Step back and lower with control. Push through the front foot to return.'],
  ['wallSit', 'Wall sit', 'Quads & glutes', 'Bodyweight', 'Rest your back against a wall and hold at a comfortable depth.', 'seconds'],
  ['goblet', 'Goblet squat', 'Quads & glutes', 'Dumbbells', 'Hold one dumbbell close to your chest as you squat.'],
  ['weightedLunge', 'Dumbbell reverse lunge', 'Quads & glutes', 'Dumbbells', 'Hold the weights at your sides and keep your front foot planted.'],
  ['bridge', 'Glute bridge', 'Hamstrings & glutes', 'Bodyweight', 'Push through your feet to lift your hips, then lower slowly.'],
  ['walkout', 'Hamstring walkout', 'Hamstrings & glutes', 'Bodyweight', 'From a bridge, take small heel steps away and back.'],
  ['deadlift', 'Dumbbell Romanian deadlift', 'Hamstrings & glutes', 'Dumbbells', 'Send your hips back with soft knees and keep the weights close to your legs.'],
  ['weightedBridge', 'Dumbbell glute bridge', 'Hamstrings & glutes', 'Dumbbells', 'Hold a dumbbell securely across your hips and press through your feet.'],
  ['calfRaise', 'Calf raise', 'Calves', 'Bodyweight', 'Rise onto the balls of your feet, then lower your heels slowly.'],
  ['oneCalf', 'Single-leg calf raise', 'Calves', 'Bodyweight', 'Raise one heel at a time. Use a wall for balance if needed.'],
  ['weightedCalf', 'Dumbbell calf raise', 'Calves', 'Dumbbells', 'Hold the weights at your sides and raise both heels with control.'],
  ['situp', 'Sit-up', 'Core', 'Bodyweight', 'Keep your feet planted and curl up without pulling on your head.'],
  ['deadbug', 'Dead bug', 'Core', 'Bodyweight', 'Lower opposite arm and leg while keeping your ribs and pelvis steady.'],
  ['birdDog', 'Bird dog', 'Core', 'Bodyweight', 'Reach opposite arm and leg without twisting your hips.'],
  ['carry', 'Suitcase carry', 'Core', 'Dumbbells', 'Walk with a dumbbell on one side and keep your shoulders level.', 'seconds'],
  ['burpee', 'Burpee', 'Full body', 'Bodyweight', 'Place your hands down, move your feet back to plank, then return to standing.'],
  ['stepBurpee', 'Step-back burpee', 'Full body', 'Bodyweight', 'Place your hands down, step back one foot at a time, then step in and stand.'],
  ['climber', 'Mountain climber', 'Full body', 'Bodyweight', 'From a high plank, draw one knee in at a time while keeping hips steady.'],
  ['jack', 'Jumping jack', 'Full body', 'Bodyweight', 'Land softly as your feet move apart and together.'],
  ['thruster', 'Dumbbell squat to press', 'Full body', 'Dumbbells', 'Stand from the squat before pressing the dumbbells overhead.'],
  ['farmers', 'Farmer’s carry', 'Full body', 'Dumbbells', 'Walk tall with a dumbbell at each side and your shoulders relaxed.', 'seconds'],
];

const beginner = new Set(['kneePushup', 'inclinePushup', 'floorPress', 'snowAngel', 'row', 'bandRow', 'curl',
  'hammerCurl', 'squat', 'wallSit', 'bridge', 'calfRaise', 'deadbug', 'birdDog', 'stepBurpee']);
const advanced = new Set(['declinePushup', 'pike', 'burpee']);
export const exercises = entries.map(([id, name, area, equipment, cue, mode = 'reps']) => ({
  id, name, area, equipment, cue, mode, difficulty: beginner.has(id) ? 'Beginner' : advanced.has(id) ? 'Advanced' : 'Intermediate',
}));

// Additional equipment-based exercises use written instructions where no drawing exists.
const additions = [
  ['bandPullApart', 'Band pull-apart', 'Back & shoulders', 'Resistance band', 'Hold the band at chest height and draw your hands apart without raising your shoulders.', 'reps', 'Beginner', false],
  ['bandCurl', 'Resistance band curl', 'Back & biceps', 'Resistance band', 'Stand on the band and bend your elbows with your upper arms still.', 'reps', 'Beginner', false],
  ['bandPress', 'Resistance band chest press', 'Chest & triceps', 'Resistance band', 'Use a secure anchor behind you at chest height. Press forward and return slowly.', 'reps', 'Intermediate', false],
  ['barbellSquat', 'Barbell squat', 'Quads & glutes', 'Barbell + rack', 'Use a secure rack and set the safeties. Brace your trunk and squat with knees following toes.', 'reps', 'Advanced', true],
  ['barbellDeadlift', 'Barbell deadlift', 'Hamstrings & glutes', 'Barbell', 'Keep the bar close to your legs, brace your trunk, and stand by extending hips and knees.', 'reps', 'Intermediate', true],
  ['barbellPress', 'Barbell bench press', 'Chest & triceps', 'Barbell + bench + rack', 'Use rack safeties or a spotter. Lower the bar with control and press upward.', 'reps', 'Intermediate', true],
  ['barbellRow', 'Barbell bent-over row', 'Back & biceps', 'Barbell', 'Hinge at your hips and draw the bar toward your lower ribs with control.', 'reps', 'Intermediate', true],
  ['kettlebellGoblet', 'Kettlebell goblet squat', 'Quads & glutes', 'Kettlebell', 'Hold the bell close to your chest, squat to a comfortable depth, and stand.', 'reps', 'Beginner', true],
  ['kettlebellDeadlift', 'Kettlebell deadlift', 'Hamstrings & glutes', 'Kettlebell', 'Hinge at your hips to grasp the bell, then stand tall with the bell close to your body.', 'reps', 'Beginner', true],
  ['pullup', 'Pull-up', 'Back & biceps', 'Pull-up bar', 'Grip a securely mounted bar. Pull your chest upward without swinging and lower with control.', 'reps', 'Advanced', false],
  ['deadHang', 'Dead hang', 'Back & shoulders', 'Pull-up bar', 'Grip a securely mounted bar and hang with control for a comfortable duration.', 'seconds', 'Intermediate', false],
  ['cableRow', 'Seated cable row', 'Back & biceps', 'Cable machine', 'Sit upright and draw the handle toward your lower ribs, then extend your arms slowly.', 'reps', 'Beginner', true],
  ['cableTriceps', 'Cable triceps pushdown', 'Chest & triceps', 'Cable machine', 'Keep your upper arms beside your ribs and straighten your elbows without leaning.', 'reps', 'Beginner', true],
  ['latPulldown', 'Lat pulldown', 'Back & biceps', 'Cable machine', 'Pull the bar toward your upper chest and return slowly without swinging.', 'reps', 'Beginner', true],
  ['legPress', 'Leg press', 'Quads & glutes', 'Gym machine', 'Keep your back supported and feet planted. Press smoothly without locking your knees.', 'reps', 'Beginner', true],
  ['legCurlMachine', 'Seated leg curl', 'Hamstrings & glutes', 'Gym machine', 'Adjust the pads for your legs, then curl your heels down and back under control.', 'reps', 'Beginner', true],
  ['machineChestPress', 'Machine chest press', 'Chest & triceps', 'Gym machine', 'Adjust the seat so handles are near chest height. Press forward and return slowly.', 'reps', 'Beginner', true],
  ['stepUp', 'Step-up', 'Quads & glutes', 'Bodyweight + sturdy step', 'Place your whole foot on a stable low step. Stand tall before stepping down slowly.', 'reps', 'Beginner', false],
  ['stabilityBallCurl', 'Stability ball hamstring curl', 'Hamstrings & glutes', 'Stability ball', 'Lie on your back with heels on the ball. Lift your hips and roll the ball toward you.', 'reps', 'Intermediate', false],
];
exercises.push(...additions.map(([id, name, area, equipment, cue, mode, difficulty, weighted]) => ({
  id, name, area, equipment, cue, mode, difficulty, weighted, illustrated: false,
})));

export const swapGroups = [
  [['kneePushup', 'Easier'], ['inclinePushup', 'Easier'], ['pushup', 'Standard'], ['declinePushup', 'Harder']],
  [['row', 'Dumbbell'], ['bandRow', 'Band alternative']],
  [['burpee', 'Standard'], ['stepBurpee', 'No-jump alternative']],
];
