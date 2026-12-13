import { routines, holdSteps, sideCue } from './routines.js';
import { createTimer } from './timer.js';
import { drawPose } from './poses.js';
import { areas, stretchesFor } from './library.js';
import { initFitness } from './fitness.js';

const byId = id => document.getElementById(id);
const screens = ['home', 'stretch', 'library', 'preview', 'session', 'finished', 'fitness'];
const schemeColors = {
  navy: ['#f2f5fb', '#101b30'],
  plum: ['#f8f2f8', '#24162b'],
  slate: ['#f4f5f6', '#1b2027'],
  red: ['#fff3f2', '#2a1719'],
  yellow: ['#fcf8e9', '#242014'],
  green: ['#eff8f1', '#14251c'],
  orange: ['#fff5eb', '#2a1c13'],
  brown: ['#f7f1ea', '#251e19'],
};
const figure = byId('figure');
const displayName = step => step.side ? step.name + ' · ' + step.side : step.name;
const routineSeconds = routine => routine.steps.reduce((sum, step) => sum + step.seconds, 0);
const routineDuration = routine => {
  const seconds = routineSeconds(routine);
  return Math.floor(seconds / 60) + ' min' + (seconds % 60 ? ' ' + seconds % 60 + ' sec' : '');
};
const routineName = routine => routine.name + ' · ' + routineDuration(routine);
let selected;
let session;
let holdTimer;
let holdRunning = false;
let lastHoldSecond;
let lastHoldIndex;
let librarySteps;
let wakeLock;
let wakeRequest = false;
let audio;
let inspectedStretch;
let fitness;

function readSetting(key) {
  try { return localStorage.getItem('stretch-' + key); } catch { return null; }
}

function saveSetting(key, value) {
  try { localStorage.setItem('stretch-' + key, value); } catch { /* Storage can be disabled. */ }
}

let dark = (readSetting('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
let chime = readSetting('chime') === 'on';
const savedScheme = readSetting('scheme');
let scheme = Object.hasOwn(schemeColors, savedScheme) ? savedScheme : 'navy';

function paintTheme() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.scheme = scheme;
  document.querySelector('meta[name="theme-color"]').content = schemeColors[scheme][Number(dark)];
  byId('theme').setAttribute('aria-pressed', dark);
  if (session?.shown >= 0) paintPose(session.routine.steps[session.shown]);
  if (byId('stretch-card').open) paintLibrarySide(librarySteps?.[lastHoldIndex]?.side);
  fitness?.redrawCharts();
}

function paintSound() {
  byId('sound').textContent = chime ? 'Chime on' : 'Chime off';
  byId('sound').setAttribute('aria-pressed', chime);
}

function unlockAudio() {
  if (!chime || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch { /* Audio availability varies by device. */ }
}

function playChime(completion = false) {
  if (!chime || audio?.state !== 'running') return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  const duration = completion ? .36 : .18;
  tone.type = 'sine';
  tone.frequency.value = 660;
  volume.gain.setValueAtTime(0.001, now);
  volume.gain.exponentialRampToValueAtTime(0.13, now + 0.025);
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration - .01);
  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(now + duration);
}

function releaseWakeLock() {
  const lock = wakeLock;
  wakeLock = undefined;
  lock?.release().catch(() => {});
}

async function keepAwake() {
  if (!navigator.wakeLock || wakeRequest || wakeLock || document.hidden || !(session?.running || holdRunning)) return;
  wakeRequest = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (document.hidden || !(session?.running || holdRunning) || lock.released) {
      await lock.release();
      return;
    }
    wakeLock = lock;
    lock.addEventListener('release', () => {
      if (wakeLock === lock) wakeLock = undefined;
    });
  } catch { /* The browser or device may decline the request. */ }
  finally { wakeRequest = false; }
}

function show(screen, focusId, navigation = screen) {
  if (screen !== 'session' && session) {
    session = undefined;
    releaseWakeLock();
  }
  if (screen === 'home') fitness?.renderToday();
  for (const id of screens) byId(id).hidden = id !== screen;
  for (const [tab, id] of Object.entries({ home: 'nav-home', library: 'browse-library', history: 'nav-history', progress: 'nav-progress' })) {
    byId(id).setAttribute('aria-current', tab === navigation ? 'page' : 'false');
  }
  byId(focusId).focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function openPreview(routine) {
  selected = routine;
  byId('preview-title').textContent = routine.name;
  byId('preview-time').textContent = routineDuration(routine) + ' · includes changeovers';
  const sections = [];
  let list;
  let position;
  for (const hold of routine.holds) {
    if (hold.side === 'Right') continue;
    if (hold.position !== position) {
      position = hold.position;
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = position === 'standing' ? 'Standing' : 'Lying down';
      list = document.createElement('ul');
      section.append(heading, list);
      sections.push(section);
    }
    const duration = hold.seconds + (hold.side ? ' sec per side' : ' sec');
    list.append(stretchRow(hold, duration));
  }
  byId('sequence').replaceChildren(...sections);
  show('preview', 'preview-title', 'home');
}

function stretchRow(hold, detail, fromLibrary = false) {
  const row = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stretch-row';
  const description = document.createElement('span');
  description.textContent = detail;
  const arrow = document.createElement('span');
  arrow.textContent = '→';
  arrow.setAttribute('aria-hidden', 'true');
  button.append(hold.name, description, arrow);
  button.addEventListener('click', () => openStretchCard(hold, detail, fromLibrary));
  row.append(button);
  return row;
}

function renderLibrary() {
  const entries = stretchesFor(byId('library-type').value);
  byId('library-count').textContent = entries.length + (entries.length === 1 ? ' movement' : ' movements');
  byId('library-list').replaceChildren(...entries.map(hold => {
    const position = { lying: 'Lying down', standing: 'Standing', floor: 'On the floor' }[hold.position];
    const detail = hold.type === 'Stretch' ? position : hold.type + ' · ' + position;
    return stretchRow(hold, detail, true);
  }));
}

function openStretchCard(hold, detail, fromLibrary) {
  inspectedStretch = hold;
  librarySteps = undefined;
  byId('stretch-title').textContent = hold.name;
  byId('stretch-duration').textContent = !fromLibrary && hold.side ? detail + ' · Left side shown' : detail;
  byId('close-stretch').textContent = fromLibrary ? 'Back to library' : 'Back to routine';
  byId('close-stretch').classList.toggle('primary', !fromLibrary);
  byId('library-timer').hidden = !fromLibrary;
  byId('hold-side-label').hidden = !hold.side;
  byId('hold-side-phase').hidden = !hold.side;
  byId('hold-duration-label').textContent = hold.side ? 'Duration per side' : 'Duration';
  if (fromLibrary) {
    byId('hold-duration').value = '30';
    byId('hold-side').value = 'Both';
    renderHold();
  }
  byId('stretch-card').showModal();
  paintLibrarySide();
}

function paintLibrarySide(side) {
  const chosen = byId('library-timer').hidden ? '' : byId('hold-side').value;
  const shown = inspectedStretch.side ? (side || (chosen === 'Right' ? 'Right' : 'Left')) : '';
  byId('stretch-cue').textContent = sideCue(inspectedStretch.cue, shown);
  paintPose({ ...inspectedStretch, side: shown }, byId('stretch-figure'));
}

function paintPose(step, canvas = figure) {
  drawPose(canvas, step.pose, step.side, step.position !== 'standing');
}

function formatTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function renderHold(withChime = false) {
  const duration = byId('hold-duration');
  const state = holdTimer?.read();
  const step = state && librarySteps[state.index];
  const previous = librarySteps?.[lastHoldIndex];
  const finished = Boolean(state && !step);
  holdRunning = state?.running ?? false;
  const seconds = state?.seconds ?? Number(duration.value);
  if (withChime) {
    if (previous?.kind === 'hold' && state.index !== lastHoldIndex) playChime(true);
    else if (step?.kind === 'hold' && holdRunning && seconds >= 1 && seconds <= 3
        && (seconds !== lastHoldSecond || state.index !== lastHoldIndex)) playChime();
  }
  if (step && state.index !== lastHoldIndex && inspectedStretch) paintLibrarySide(step.side);
  lastHoldIndex = state?.index;
  lastHoldSecond = seconds;
  const countdown = formatTime(seconds);
  if (byId('hold-countdown').textContent !== countdown) byId('hold-countdown').textContent = countdown;
  const status = finished ? 'Timer complete' : holdTimer && !holdRunning ? 'Paused' : '';
  if (byId('hold-status').textContent !== status) byId('hold-status').textContent = status;
  const phase = step?.name ?? (step?.side ? step.side + ' side' : '');
  if (byId('hold-side-phase').textContent !== phase) byId('hold-side-phase').textContent = phase;
  byId('hold-toggle').textContent = finished ? 'Start again' : holdRunning ? 'Pause' : holdTimer ? 'Resume' : 'Start timer';
  duration.disabled = Boolean(holdTimer && !finished);
  byId('hold-side').disabled = duration.disabled;
  if (finished) {
    holdTimer = undefined;
    releaseWakeLock();
  }
}

function finish(completed) {
  const { routine, logId, skipped } = session;
  session = undefined;
  releaseWakeLock();
  if (completed) {
    fitness?.logPreset(logId, routine.minutes, routineSeconds(routine) - skipped, ...(routine.edited ? [routine.name] : []));
    byId('finished-routine').textContent = routineName(routine);
    show('finished', 'finished-title', 'home');
  } else {
    openPreview(routine);
  }
}

function render(withChime = false) {
  if (!session) return;
  const state = session.timer.read();
  const step = session.routine.steps[state.index];
  const previous = session.routine.steps[session.shown];
  if (withChime && previous?.kind === 'hold' && state.index !== session.shown) {
    playChime(true);
  } else if (withChime && step?.kind === 'hold' && state.running && state.seconds >= 1 && state.seconds <= 3
      && (session.shown !== state.index || session.lastSecond !== state.seconds)) {
    playChime();
  }
  session.lastSecond = state.seconds;
  if (!step) {
    finish(true);
    return;
  }
  session.running = state.running;
  if (session.shown !== state.index) {
    session.shown = state.index;
    const following = session.routine.steps[state.index + 1];
    const nextHold = session.routine.steps[state.index + (step.kind === 'hold' ? 2 : 1)];
    byId('step-title').textContent = step.kind === 'hold' ? displayName(step) : step.name;
    byId('cue').textContent = step.kind === 'hold' ? step.cue : 'Ease out and set up for the next hold.';
    const nextLabel = nextHold ? displayName(nextHold) : 'Finish';
    byId('next').textContent = 'Next: ' + nextLabel
      + (following?.name === 'Switch sides' ? ' · switch sides' : '');
    paintPose(step);
  }
  const phase = state.running ? (step.kind === 'hold' ? 'Hold' : 'Changeover') : 'Paused';
  if (byId('phase').textContent !== phase) byId('phase').textContent = phase;
  const countdown = formatTime(state.seconds);
  if (byId('countdown').textContent !== countdown) byId('countdown').textContent = countdown;
  const elapsed = session.elapsed[state.index] + step.seconds - state.seconds;
  byId('progress').value = elapsed / session.total;
  byId('pause').textContent = state.running ? 'Pause' : 'Resume';
}

function pauseSession(event) {
  if (holdRunning) {
    holdTimer.pause(event?.timeStamp);
    releaseWakeLock();
    renderHold();
  }
  if (!session?.running) return;
  session.timer.pause(event?.timeStamp);
  releaseWakeLock();
  render();
}

byId('theme').addEventListener('click', () => {
  dark = !dark;
  saveSetting('theme', dark ? 'dark' : 'light');
  paintTheme();
});
byId('sound').addEventListener('click', () => {
  chime = !chime;
  saveSetting('chime', chime ? 'on' : 'off');
  paintSound();
  unlockAudio();
  playChime();
});
byId('options').addEventListener('click', () => {
  fitness?.loadOptions();
  byId('options-card').showModal();
});
byId('scheme').value = scheme;
byId('scheme').addEventListener('change', event => {
  scheme = event.target.value;
  saveSetting('scheme', scheme);
  paintTheme();
});
for (const area of areas) {
  const option = document.createElement('option');
  option.value = area;
  option.textContent = area;
  byId('library-type').append(option);
}
byId('library-type').addEventListener('change', renderLibrary);
function openLibrary() {
  renderLibrary();
  show('library', 'library-title');
}
byId('browse-library').addEventListener('click', openLibrary);
byId('stretch-library').addEventListener('click', openLibrary);
byId('hold-duration').addEventListener('change', renderHold);
byId('hold-side').addEventListener('change', () => { renderHold(); paintLibrarySide(); });
byId('hold-toggle').addEventListener('click', () => {
  if (holdRunning) {
    pauseSession();
    return;
  }
  unlockAudio();
  if (!holdTimer) {
    librarySteps = holdSteps(Number(byId('hold-duration').value), inspectedStretch?.side ? byId('hold-side').value : '');
    holdTimer = createTimer(librarySteps);
    lastHoldIndex = undefined;
  }
  holdTimer.resume();
  renderHold();
  keepAwake();
});
byId('stretch-card').addEventListener('close', () => {
  if (!holdTimer || byId('stretch-card').open) return;
  holdTimer = undefined;
  holdRunning = false;
  releaseWakeLock();
});
function renderPresets(presets = routines) {
  const container = byId('presets');
  container.replaceChildren();
  for (const routine of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset';
    const title = document.createElement('strong');
    title.textContent = routine.name;
    const duration = document.createElement('span');
    duration.textContent = routineDuration(routine);
    const arrow = document.createElement('span');
    arrow.textContent = '→';
    arrow.setAttribute('aria-hidden', 'true');
    button.append(title, duration, arrow);
    button.addEventListener('click', () => openPreview(routine));
    container.append(button);
  }
}
renderPresets();
document.querySelectorAll('[data-home]').forEach(button => {
  button.addEventListener('click', () => show('home', 'home-title'));
});
function openStretch() {
  show('stretch', 'stretch-presets-title', 'home');
}
document.querySelectorAll('[data-stretch]').forEach(button => button.addEventListener('click', openStretch));
function startRoutine(routine) {
  selected = routine;
  unlockAudio();
  let total = 0;
  const elapsed = selected.steps.map(step => {
    const previous = total;
    total += step.seconds;
    return previous;
  });
  session = { routine: selected, timer: createTimer(selected.steps), elapsed, total, shown: -1, logId: crypto.randomUUID(), skipped: 0 };
  byId('session-name').textContent = routineName(selected);
  session.timer.resume();
  render();
  show('session', 'step-title', 'home');
  keepAwake();
}
byId('start').addEventListener('click', () => startRoutine(selected));
byId('edit-preset').addEventListener('click', () => fitness?.editPreset(selected));
byId('quick-stretch').addEventListener('click', openStretch);
byId('pause').addEventListener('click', () => {
  if (session.running) {
    pauseSession();
  } else {
    unlockAudio();
    session.timer.resume();
    render();
    keepAwake();
  }
});
byId('skip').addEventListener('click', () => {
  const state = session.timer.read();
  session.skipped += state.seconds;
  session.timer.skip();
  render();
});
byId('end').addEventListener('click', () => finish(false));
document.addEventListener('visibilitychange', event => {
  if (document.hidden) pauseSession(event);
});
window.addEventListener('blur', pauseSession);
window.addEventListener('pagehide', pauseSession);
document.addEventListener('freeze', pauseSession);
setInterval(() => {
  if (document.hidden) pauseSession();
  else if (session?.running) render(true);
  else if (holdRunning) renderHold(true);
}, 100);
paintTheme();
paintSound();
fitness = initFitness({ show, unlockAudio, playChime, renderPresets, openStretch });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline setup failed.', error));
}
