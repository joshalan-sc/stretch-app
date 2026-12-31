export const illustrationPaths = {
  "pushup": "./assets/illustrations/pushup.png",
  "kneePushup": "./assets/illustrations/kneePushup.png",
  "inclinePushup": "./assets/illustrations/inclinePushup.png",
  "declinePushup": "./assets/illustrations/declinePushup.png",
  "floorPress": "./assets/illustrations/floorPress.png",
  "benchPress": "./assets/illustrations/benchPress.png",
  "triceps": "./assets/illustrations/triceps.png",
  "snowAngel": "./assets/illustrations/snowAngel.png",
  "row": "./assets/illustrations/row.png",
  "bandRow": "./assets/illustrations/bandRow.png",
  "curl": "./assets/illustrations/curl.png",
  "hammerCurl": "./assets/illustrations/hammerCurl.png",
  "pike": "./assets/illustrations/pike.png",
  "taps": "./assets/illustrations/taps.png",
  "overheadPress": "./assets/illustrations/overheadPress.png",
  "lateralRaise": "./assets/illustrations/lateralRaise.png",
  "reverseFly": "./assets/illustrations/reverseFly.png",
  "squat": "./assets/illustrations/squat.png",
  "lunge": "./assets/illustrations/lunge.png",
  "wallSit": "./assets/illustrations/wallSit.png",
  "goblet": "./assets/illustrations/goblet.png",
  "weightedLunge": "./assets/illustrations/weightedLunge.png",
  "bridge": "./assets/illustrations/bridge.png",
  "walkout": "./assets/illustrations/walkout.png",
  "deadlift": "./assets/illustrations/deadlift.png",
  "weightedBridge": "./assets/illustrations/weightedBridge.png",
  "calfRaise": "./assets/illustrations/calfRaise.png",
  "oneCalf": "./assets/illustrations/oneCalf.png",
  "weightedCalf": "./assets/illustrations/weightedCalf.png",
  "situp": "./assets/illustrations/situp.png",
  "deadbug": "./assets/illustrations/deadbug.png",
  "birdDog": "./assets/illustrations/birdDog.png",
  "carry": "./assets/illustrations/carry.png",
  "burpee": "./assets/illustrations/burpee.png",
  "stepBurpee": "./assets/illustrations/stepBurpee.png",
  "climber": "./assets/illustrations/climber.png",
  "jack": "./assets/illustrations/jack.png",
  "thruster": "./assets/illustrations/thruster.png",
  "farmers": "./assets/illustrations/farmers.png",
  "bandPullApart": "./assets/illustrations/bandPullApart.png",
  "bandCurl": "./assets/illustrations/bandCurl.png",
  "bandPress": "./assets/illustrations/bandPress.png",
  "barbellSquat": "./assets/illustrations/barbellSquat.png",
  "barbellDeadlift": "./assets/illustrations/barbellDeadlift.png",
  "barbellPress": "./assets/illustrations/barbellPress.png",
  "barbellRow": "./assets/illustrations/barbellRow.png",
  "kettlebellGoblet": "./assets/illustrations/kettlebellGoblet.png",
  "kettlebellDeadlift": "./assets/illustrations/kettlebellDeadlift.png",
  "pullup": "./assets/illustrations/pullup.png",
  "deadHang": "./assets/illustrations/deadHang.png",
  "cableRow": "./assets/illustrations/cableRow.png",
  "cableTriceps": "./assets/illustrations/cableTriceps.png",
  "latPulldown": "./assets/illustrations/latPulldown.png",
  "legPress": "./assets/illustrations/legPress.png",
  "legCurlMachine": "./assets/illustrations/legCurlMachine.png",
  "machineChestPress": "./assets/illustrations/machineChestPress.png",
  "stepUp": "./assets/illustrations/stepUp.png",
  "stabilityBallCurl": "./assets/illustrations/stabilityBallCurl.png",
  "wallPushup": "./assets/illustrations/wallPushup.png",
  "heelSlide": "./assets/illustrations/heelSlide.png",
  "chairStand": "./assets/illustrations/chairStand.png",
  "stretch-frontPlank": "./assets/illustrations/stretch-frontPlank.png",
  "stretch-kneelingPlank": "./assets/illustrations/stretch-kneelingPlank.png",
  "stretch-sidePlank": "./assets/illustrations/stretch-sidePlank.png",
  "stretch-bridgeHold": "./assets/illustrations/stretch-bridgeHold.png",
  "march": "./assets/illustrations/march.png",
  "stepTouch": "./assets/illustrations/stepTouch.png",
  "highKnees": "./assets/illustrations/highKnees.png",
  "heelKicks": "./assets/illustrations/heelKicks.png",
  "shadowBox": "./assets/illustrations/shadowBox.png",
  "skaterStep": "./assets/illustrations/skaterStep.png",
  "stepJack": "./assets/illustrations/stepJack.png",
  "singleBalance": "./assets/illustrations/singleBalance.png",
  "seatedHeel": "./assets/illustrations/seatedHeel.png",
  "tandemBalance": "./assets/illustrations/tandemBalance.png",
  "seatedHamstring": "./assets/illustrations/seatedHamstring.png",
  "stretch-reach": "./assets/illustrations/stretch-reach.png",
  "stretch-side": "./assets/illustrations/stretch-side.png",
  "stretch-chest": "./assets/illustrations/stretch-chest.png",
  "stretch-calf": "./assets/illustrations/stretch-calf.png",
  "stretch-neck": "./assets/illustrations/stretch-neck.png",
  "stretch-shoulder": "./assets/illustrations/stretch-shoulder.png",
  "stretch-wrist": "./assets/illustrations/stretch-wrist.png",
  "stretch-fold": "./assets/illustrations/stretch-fold.png",
  "stretch-wide": "./assets/illustrations/stretch-wide.png",
  "stretch-knees": "./assets/illustrations/stretch-knees.png",
  "stretch-twist": "./assets/illustrations/stretch-twist.png",
  "stretch-rest": "./assets/illustrations/stretch-rest.png",
  "stretch-knee": "./assets/illustrations/stretch-knee.png",
  "stretch-figure": "./assets/illustrations/stretch-figure.png",
  "stretch-hamstring": "./assets/illustrations/stretch-hamstring.png",
  "stretch-butterfly": "./assets/illustrations/stretch-butterfly.png",
  "stretch-anklePumps": "./assets/illustrations/stretch-anklePumps.png",
  "stretch-ankleCircles": "./assets/illustrations/stretch-ankleCircles.png",
  "stretch-bentCalf": "./assets/illustrations/stretch-bentCalf.png",
  "stretch-heelHinge": "./assets/illustrations/stretch-heelHinge.png",
  "stretch-headTurn": "./assets/illustrations/stretch-headTurn.png",
  "stretch-upwardSalute": "./assets/illustrations/stretch-upwardSalute.png"
};

export function paintIllustration(image, id, alt = '') {
  const path = Object.hasOwn(illustrationPaths, id) ? illustrationPaths[id] : undefined;
  image.hidden = !path;
  if (!path) {
    image.removeAttribute?.('src');
    return false;
  }
  image.alt = alt;
  if (image.getAttribute?.('src') !== path) image.src = path;
  return true;
}

export function illustration(document, id) {
  if (!Object.hasOwn(illustrationPaths, id)) return null;
  const image = document.createElement('img');
  image.loading = 'lazy';
  image.decoding = 'async';
  paintIllustration(image, id);
  return image;
}
