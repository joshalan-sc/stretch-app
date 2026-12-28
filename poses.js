// Coordinates: head, neck, hip, elbows/hands, knees/feet.
const upright = [[100,25],[100,51],[100,104],[78,76,68,101],[122,76,132,101],[88,132,82,163],[112,132,118,163]];
const floor = [[44,125],[65,135],[110,142],[80,124,99,117],[78,143,96,146],[134,119,154,149],[134,146,170,149]];
const shapes = {
  frontPlank: [[38,96],[57,106],[108,116],[63,150,30,150],[58,153,26,153],[139,132,174,151],[137,136,171,154]],
  kneelingPlank: [[39,93],[58,103],[104,123],[64,150,31,150],[59,153,27,153],[139,151,170,146],[134,154,166,151]],
  sidePlank: [[46,92],[64,103],[109,119],[62,151,33,151],[89,113,102,120],[142,149,164,132],[139,153,166,137]],
  bridgeHold: [[37,136],[56,141],[107,116],[78,143,105,149],[77,150,104,153],[137,101,151,150],[143,101,159,153]],
  anklePumps: {5:[146,140,177,142], 6:[147,148,177,153]},
  ankleCircles: {5:[146,140,174,136], 6:[147,148,177,153]},
  bentCalf: {0:[111,29], 1:[107,54], 2:[100,108], 5:[115,134,126,163], 6:[82,134,70,163]},
  heelHinge: {0:[133,51], 1:[116,67], 2:[89,104], 3:[102,92,118,116], 4:[111,93,123,118], 5:[112,132,142,160], 6:[81,135,80,163]},
  headTurn: {0:[96,25]},
  upwardSalute: {3:[78,29,71,8], 4:[122,29,129,8]},
  reach: {3:[80,30,85,8], 4:[120,30,115,8]},
  side: {0:[85,33], 1:[91,55], 3:[69,42,61,23], 4:[102,30,82,10]},
  chest: {3:[72,66,50,53], 4:[128,66,150,53]},
  calf: {0:[117,27], 1:[111,52], 2:[98,102], 3:[126,73,148,63], 4:[134,78,157,72], 5:[132,126,133,160], 6:[76,132,52,160]},
  neck: {0:[87,29]},
  shoulder: {3:[99,67,133,61], 4:[127,86,111,65]},
  wrist: {3:[76,75,53,78], 4:[100,82,57,81]},
  fold: {0:[148,70], 1:[132,79], 2:[82,105], 3:[126,104,104,125], 4:[137,104,114,124], 5:[101,133,86,163], 6:[113,132,107,163]},
  wide: {2:[75,106], 3:[62,82,64,111], 4:[105,77,113,102], 5:[53,130,48,163], 6:[118,127,158,163]},
  knees: {3:[83,111,112,94], 4:[84,125,124,101], 5:[107,94,146,115], 6:[123,100,154,126]},
  twist: {3:[56,109,40,87], 4:[85,146,103,158], 5:[134,112,144,141], 6:[128,105,143,132]},
  rest: {3:[47,111,20,112], 4:[47,120,18,123], 5:[146,141,180,146], 6:[146,147,178,152]},
  knee: {3:[78,105,105,91], 4:[89,113,115,98], 5:[107,92,136,119], 6:[141,119,163,149]},
  figure: {3:[83,115,118,109], 4:[84,141,117,131], 5:[154,130,135,107], 6:[133,107,157,150]},
  hamstring: {3:[78,108,124,99], 4:[87,122,126,108], 5:[128,100,130,60], 6:[143,119,164,149]},
  butterfly: {3:[76,148,90,150], 4:[80,124,95,126], 5:[142,117,159,142], 6:[142,158,159,144]},
};

export function drawPose(canvas, pose, side, lying, frame) {
  const ctx = canvas.getContext('2d');
  const colors = getComputedStyle(canvas);
  const height = canvas.height / 2;
  const width = canvas.width / 2;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2 - 100, height / 2 - 89 + (lying ? -42 : 0));
  ctx.fillStyle = colors.getPropertyValue('--halo').trim();
  ctx.beginPath();
  ctx.arc(100, lying ? 128 : 89, 73, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.getPropertyValue('--line').trim();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, lying ? 160 : 168);
  ctx.lineTo(188, lying ? 160 : 168);
  ctx.stroke();
  // Standing poses face the viewer. Keep the floor figure on its mat.
  if ((!lying && side === 'Left') || (lying && side === 'Right')) {
    ctx.translate(200, 0);
    ctx.scale(-1, 1);
  }
  const [head, neck, hip, farArm, nearArm, farLeg, nearLeg] = (lying ? floor : upright)
    .map((point, index) => (frame?.joints ?? shapes[pose])?.[index] ?? point);
  function line(color, width, ...points) {
    ctx.strokeStyle = colors.getPropertyValue(color).trim();
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach(point => ctx.lineTo(...point));
    ctx.stroke();
  }
  if (frame?.support) line('--figure-alt', 4, ...frame.support);
  if (frame?.band) {
    line('--paper', 5, ...frame.band);
    line('--accent', 2, ...frame.band);
  }
  // Shape the shirt and shorts first, then outline near limbs where they cross the far limbs.
  const joint = (point, radius, color) => {
    ctx.fillStyle = colors.getPropertyValue(color).trim();
    ctx.beginPath();
    ctx.arc(...point, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  function limb(origin, coords, width, shade, leg = false) {
    const bend = coords.slice(0, 2);
    const end = coords.slice(2);
    line('--paper', width + 3, origin, bend, end);
    line(shade, width, origin, bend, end);
    joint(bend, width / 2, shade);
    joint(end, width / 2, shade);
    if (leg && (end[1] >= 146 || !lying)) {
      const outward = !lying ? (end[0] < hip[0] ? -1 : 1) : 1;
      line('--paper', width + 2, end, [end[0] + 8 * outward, end[1] + 2]);
      line(shade, width - 1, end, [end[0] + 8 * outward, end[1] + 2]);
    }
  }
  limb(hip, farLeg, 10, '--figure-alt', true);
  limb(neck, farArm, 8, '--figure-alt');
  limb(hip, nearLeg, 11, '--figure', true);
  line('--figure-alt', 7, head, neck);
  line('--paper', 23, neck, hip);
  line('--accent', 19, neck, hip);
  line('--figure-alt', 13, hip, [hip[0] + (neck[0] - hip[0]) * .24, hip[1] + (neck[1] - hip[1]) * .24]);
  limb(neck, nearArm, 9, '--figure');
  ctx.fillStyle = colors.getPropertyValue('--figure').trim();
  ctx.beginPath();
  ctx.arc(...head, 11, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, y, angle = 0] of frame?.weights ?? []) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillRect(-10, -2, 20, 4);
    ctx.fillRect(-10, -6, 5, 12);
    ctx.fillRect(5, -6, 5, 12);
    ctx.restore();
  }
  ctx.restore();
}
