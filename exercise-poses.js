// Coordinates use the stretch renderer's head, neck, hip, arm and leg order.
const frame = (joints = {}, options = {}) => ({ joints, ...options });
const floor = (joints, options) => frame(joints, { floor: true, ...options });
const feetFlat = frame();
const highPlank = [[34,82],[55,94],[101,113],[62,123,64,151],[70,125,72,151],[140,133,173,153],[139,138,169,154]];
const lowPushup = [[32,119],[53,128],[104,137],[84,128,64,151],[89,133,72,151],[140,143,173,153],[138,147,169,154]];
const highKnees = { 5:[139,151,165,144], 6:[137,153,163,148] };
const floorVariant = (base, joints) => floor({ ...base, ...joints });
const squat = { 0:[106,58],1:[100,80],2:[83,119],3:[102,91,126,91],4:[112,95,137,96],5:[121,126,102,163],6:[110,132,90,163] };
const lunge = { 0:[102,59],1:[100,81],2:[98,120],3:[85,100,81,122],4:[116,101,119,124],5:[138,120,143,163],6:[62,150,33,163] };
const bridgeBase = { 3:[82,146,101,148],4:[79,150,99,153],5:[139,106,155,150],6:[143,107,162,153] };
const bridgeTop = { ...bridgeBase, 2:[104,116] };
const pressBase = { 3:[57,142,58,112],4:[81,144,82,113],5:[135,114,156,150],6:[141,119,162,153] };
const pressTop = { ...pressBase, 3:[58,104,58,79],4:[77,105,77,80] };
const bench = [[26,125],[139,125],[139,156]];
const benchPress = joints => floor({
  0:[39,104], 1:[61,113], 2:[110,114], 3:[joints[3][0],joints[3][1]-22,joints[3][2],joints[3][3]-22],
  4:[joints[4][0],joints[4][1]-22,joints[4][2],joints[4][3]-22],5:[143,118,153,153],6:[149,120,162,153],
}, { support: bench, weights: [[joints[3][2],joints[3][3]-25],[joints[4][2],joints[4][3]-25]] });
const atSides = [[68,102],[132,102]];
const rack = { 3:[76,72,75,47],4:[124,72,125,47] };
const overhead = { 3:[81,32,83,10],4:[119,32,117,10] };
const reachWeights = [[83,9],[117,9]];
const hinge = {0:[145,71],1:[129,84],2:[82,104],3:[131,109,129,138],4:[139,110,140,141],5:[105,130,91,163],6:[92,129,79,163]};
const raisedCalf = {0:[100,16],1:[100,42],2:[100,95],3:[78,67,68,92],4:[122,67,132,92],5:[88,124,83,155],6:[112,124,118,155]};
const oneCalf = {5:[80,119,91,139]};
const crawl = {0:[43,92],1:[56,109],2:[119,111],3:[55,132,55,154],4:[66,133,66,154],5:[119,151,151,153],6:[128,152,163,154]};

export const exercisePoses = {
  pushup: [['Lowered', floor(lowPushup)], ['Raised', floor(highPlank)]],
  kneePushup: [['Lowered', floorVariant(lowPushup, highKnees)], ['Raised', floorVariant(highPlank, highKnees)]],
  inclinePushup: [
    ['Lowered', floor({ ...lowPushup, 0:[32,83],1:[53,92],2:[104,117],3:[81,94,64,114],4:[89,97,72,114] }, {support:[[40,120],[82,120],[82,158]]})],
    ['Raised', floor({ ...highPlank, 0:[33,49],1:[54,63],2:[103,101],3:[60,87,64,114],4:[67,88,72,114] }, {support:[[40,120],[82,120],[82,158]]})],
  ],
  declinePushup: [
    ['Lowered', floor({ ...lowPushup, 2:[104,122],5:[140,116,173,110],6:[138,120,168,113] }, {support:[[152,118],[189,118],[189,158]]})],
    ['Raised', floor({ ...highPlank, 2:[101,104],5:[140,107,173,110],6:[139,110,168,113] }, {support:[[152,118],[189,118],[189,158]]})],
  ],
  floorPress: [['Lowered', floor(pressBase, { weights:[[58,108],[82,109]] })], ['Pressed up', floor(pressTop, { weights:[[58,75],[77,76]] })]],
  benchPress: [['Lowered', benchPress(pressBase)], ['Pressed up', benchPress(pressTop)]],
  triceps: [['Elbows bent', frame({3:[89,27,98,46],4:[111,27,103,46]}, {weights:[[100,48]]})],
    ['Arms extended', frame({3:[89,30,97,9],4:[111,30,103,9]}, {weights:[[100,8]]})]],
  snowAngel: [['Hands by hips', floor({0:[30,142],1:[51,148],2:[106,146],3:[72,136,97,138],4:[75,151,97,151],5:[138,146,174,147],6:[139,152,175,154]})],
    ['Hands overhead', floor({0:[38,141],1:[58,148],2:[110,146],3:[42,126,17,125],4:[41,150,15,144],5:[142,147,177,147],6:[144,152,177,154]})]],
  row: [['Arm hanging', frame({ ...hinge, 3:[120,109,107,128] }, {weights:[[140,141]]})],
    ['Elbow back', frame({ ...hinge, 3:[120,109,107,128],4:[103,80,113,102] }, {weights:[[113,102]]})]],
  bandRow: [['Arm hanging', frame({ ...hinge,5:[129,132,142,163] }, {support:[[140,141],[142,163]]})],
    ['Elbow back', frame({ ...hinge,4:[103,80,113,102],5:[129,132,142,163] }, {support:[[113,102],[142,163]]})]],
  curl: [['Arms down', frame({}, {weights:atSides})], ['Curled', frame({3:[77,83,77,58],4:[123,83,123,58]}, {weights:[[77,57],[123,57]]})]],
  hammerCurl: [['Arms down', frame({}, {weights:[[68,102,Math.PI/2],[132,102,Math.PI/2]]})],
    ['Curled', frame({3:[78,82,80,58],4:[122,82,120,58]}, {weights:[[80,56,Math.PI/2],[120,56,Math.PI/2]]})]],
  pike: [['Arms straight', frame({0:[61,100],1:[76,90],2:[109,52],3:[63,126,51,160],4:[70,129,59,160],5:[134,99,159,162],6:[141,100,168,162]})],
    ['Elbows bent', frame({0:[48,141],1:[68,123],2:[112,65],3:[82,127,51,160],4:[88,127,59,160],5:[137,111,159,162],6:[144,113,168,162]})]],
  taps: [['High plank', floor(highPlank)], ['Tap shoulder', floorVariant(highPlank, {4:[88,119,57,99]})]],
  overheadPress: [['At shoulders', frame(rack, {weights:[[75,45],[125,45]]})], ['Overhead', frame(overhead, {weights:reachWeights})]],
  lateralRaise: [['Arms down', frame({}, {weights:atSides})],
    ['Arms out', frame({3:[65,54,30,55],4:[135,54,170,55]}, {weights:[[30,55],[170,55]]})]],
  reverseFly: [['Arms hanging', frame(hinge, {weights:[[129,138],[140,141]]})],
    ['Arms out', frame({ ...hinge, 3:[101,73,71,64],4:[148,105,173,117] }, {weights:[[71,64],[173,117]]})]],
  squat: [['Standing', feetFlat], ['Lowered', frame(squat)]],
  lunge: [['Standing', feetFlat], ['Step back and lower', frame(lunge)]],
  wallSit: [['Hold', frame({0:[66,49],1:[65,75],2:[65,119],3:[87,99,112,117],4:[92,99,126,118],5:[115,120,115,163],6:[126,121,126,163]}, {support:[[52,27],[52,168]]})]],
  goblet: [['Standing', frame({3:[82,80,94,58],4:[118,80,106,58]}, {weights:[[100,58,Math.PI/2]]})],
    ['Lowered', frame({ ...squat, 3:[84,109,101,89],4:[119,105,108,88] }, {weights:[[105,87,Math.PI/2]]})]],
  weightedLunge: [['Standing', frame({}, {weights:atSides})], ['Step back and lower', frame(lunge, {weights:[[81,122],[119,124]]})]],
  bridge: [['Hips down', floor(bridgeBase)], ['Hips lifted', floor(bridgeTop)]],
  walkout: [['Feet close', floor(bridgeTop)], ['Heels farther out', floor({ ...bridgeTop, 5:[138,126,172,151],6:[145,132,181,154] })]],
  deadlift: [['Standing', frame({}, {weights:atSides})], ['Hip hinge', frame(hinge, {weights:[[129,138],[140,141]]})]],
  weightedBridge: [['Hips down', floor({ ...bridgeBase, 3:[83,145,106,136],4:[82,150,114,137] }, {weights:[[109,132]]})],
    ['Hips lifted', floor({ ...bridgeTop,3:[81,138,103,112],4:[86,140,114,115] }, {weights:[[109,108]]})]],
  calfRaise: [['Heels down', feetFlat], ['Heels up', frame(raisedCalf, {support:[[83,155],[91,167],[125,167],[118,155]]})]],
  oneCalf: [['Heel down', frame(oneCalf)], ['Heel up', frame({ ...raisedCalf, ...oneCalf }, {support:[[118,155],[125,167]]})]],
  weightedCalf: [['Heels down', frame({}, {weights:atSides})], ['Heels up', frame(raisedCalf, {weights:[[68,92],[132,92]],support:[[83,155],[91,167],[125,167],[118,155]]})]],
  situp: [['Lying down', floor({ ...bridgeBase,3:[83,129,91,135],4:[83,139,92,139] })],
    ['Curled up', floor({ ...bridgeBase,0:[74,88],1:[88,106],3:[102,113,90,103],4:[110,118,98,108] })]],
  deadbug: [['Arms and knees up', floor({3:[67,108,68,78],4:[77,111,79,82],5:[110,102,147,103],6:[119,108,155,109]})],
    ['Opposite arm and leg out', floor({3:[52,112,23,96],4:[78,109,79,81],5:[112,102,148,103],6:[146,133,183,140]})]],
  birdDog: [['Hands and knees', floor(crawl)], ['Opposite arm and leg out', floor({ ...crawl,3:[32,107,13,105],6:[149,111,183,108] })]],
  carry: [['Walk tall', frame({5:[80,128,71,163],6:[126,130,138,163]}, {weights:[[132,102]]})]],
  burpee: [['High plank', floor(highPlank)], ['Back to standing', feetFlat]],
  stepBurpee: [['Step one foot back', floorVariant(highPlank, {6:[86,135,102,152]})], ['Step in and stand', feetFlat]],
  climber: [['High plank', floor(highPlank)], ['Knee forward', floor({ ...highPlank,6:[78,137,116,153] })]],
  jack: [['Feet together', frame({5:[96,132,95,163],6:[104,132,105,163]})],
    ['Feet apart', frame({3:[70,31,54,12],4:[130,31,146,12],5:[75,134,51,163],6:[125,134,149,163]})]],
  thruster: [['Squat', frame({ ...squat,3:[82,110,83,79],4:[117,110,116,79] }, {weights:[[83,78],[116,78]]})],
    ['Press overhead', frame(overhead, {weights:reachWeights})]],
  farmers: [['Walk tall', frame({5:[80,128,71,163],6:[126,130,138,163]}, {weights:atSides})]],
};
