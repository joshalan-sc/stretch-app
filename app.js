import { illustration, paintIllustration } from './illustrations.js';
import { routines, holdSteps, sideCue } from './routines.js';
import { createTimer } from './timer.js';
import { drawPose } from './poses.js';
import { areas, stretchesFor } from './library.js';
import { initFitness } from './fitness.js';
import { t, movementName, movementCue, translateStatic, languagePreference } from './i18n.js';

translateStatic(document);

const byId = id => document.getElementById(id);
const screens = ['home', 'stretch', 'library', 'preview', 'session', 'finished', 'fitness', 'about'];
const schemes = new Set(['navy', 'plum', 'slate', 'red', 'yellow', 'green', 'orange', 'brown', 'lime']);
const figure = byId('figure');
const displayName = step => movementName(step.exerciseName ? { ...step, name: step.exerciseName } : step) + (step.side ? ' · ' + t(step.side) : '');
const routineSeconds = routine => routine.steps.reduce((sum, step) => sum + step.seconds, 0);
const routineDuration = routine => {
  const seconds = routineSeconds(routine) - (routine.steps[0]?.kind === 'change' ? routine.steps[0].seconds : 0);
  return Math.floor(seconds / 60) + ' min' + (seconds % 60 ? ' ' + seconds % 60 + ' ' + t('sec') : '');
};
const routineName = routine => (routine.edited && !routine.defaultName ? routine.name : t(routine.name)) + ' · ' + routineDuration(routine);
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
let scheme = schemes.has(savedScheme) ? savedScheme : 'navy';

function paintTheme() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.scheme = scheme;
  document.querySelector('meta[name="theme-color"]').content = dark ? '#1B1B1B' : '#F9F9F5';
  byId('theme').setAttribute('aria-pressed', dark);
  byId('theme-light').setAttribute('aria-pressed', !dark);
  for (const button of document.querySelectorAll('[data-accent]')) {
    button.setAttribute('aria-pressed', button.dataset.accent === scheme);
  }
  if (session?.shown >= 0) paintPose(session.routine.steps[session.shown]);
  if (byId('stretch-card').open) paintLibrarySide(librarySteps?.[lastHoldIndex]?.side);
  fitness?.redrawCharts();
}

function paintSound() {
  byId('sound').textContent = t(chime ? 'Chime on' : 'Chime off');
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

const browserHistory = window.history;
const views = new Map();
let viewIndex = 0;
let restoringView = false;
let currentView = 0;
let historyPending = false;
function goBack(distance = -1) {
  if (historyPending) return;
  historyPending = true;
  browserHistory.go(distance);
}
const homeView = () => show('home', 'home-title');
if (browserHistory) {
  views.set(0, homeView);
  browserHistory.replaceState({ moveView: 0, moveDepth: 0 }, '');
  window.addEventListener('popstate', event => {
    historyPending = false;
    const modal = document.querySelector('dialog[open]');
    if (menuOpen) {
      paintMenu(false);
      return;
    }
    if (session || presetReview || fitness?.isWorkoutActive?.()) {
      browserHistory.pushState({ moveView: currentView, moveDepth: (event.state?.moveDepth ?? 0) + 1, ...(modal ? { moveDialog: modal.id } : {}) }, '');
      return;
    }
    restoringView = true;
    try {
      if (modal) modal.close();
      const next = event.state?.moveView ?? 0;
      if (next !== currentView) (views.get(next) ?? homeView)();
      currentView = views.has(next) ? next : 0;
      if (event.state?.moveDialog) byId(event.state.moveDialog)?.showModal();
    } finally { restoringView = false; }
  });
  for (const dialog of document.querySelectorAll('dialog[id]')) {
    const open = dialog.showModal.bind(dialog);
    dialog.showModal = () => {
      open();
      if (!restoringView) {
        const previous = browserHistory.state;
        const state = { moveView: currentView, moveDialog: dialog.id,
          moveDepth: (previous?.moveDepth ?? 0) + (previous?.moveDialog ? 0 : 1) };
        if (previous?.moveDialog) browserHistory.replaceState(state, '');
        else browserHistory.pushState(state, '');
      }
    };
    dialog.addEventListener('close', () => {
      if (!dialog.open && !restoringView && browserHistory.state?.moveDialog === dialog.id) goBack();
    });
  }
}
let currentRoute = 'home';
function show(screen, focusId, navigation = screen, restore = () => show(screen, focusId, navigation), route = screen) {
  if (browserHistory && !restoringView && route === 'home' && browserHistory.state?.moveDepth > 0) {
    goBack(-browserHistory.state.moveDepth);
    return;
  }
  if (browserHistory && !restoringView && (route !== currentRoute || browserHistory.state?.moveDialog)) {
    const modalEntry = browserHistory.state?.moveDialog;
    currentView = ++viewIndex;
    views.set(currentView, restore);
    const state = { moveView: currentView, moveDepth: (browserHistory.state?.moveDepth ?? 0) + (modalEntry ? 0 : 1) };
    if (modalEntry || currentRoute === 'session') browserHistory.replaceState({ ...state, moveDepth: browserHistory.state?.moveDepth ?? 0 }, '');
    else browserHistory.pushState(state, '');
  }
  currentRoute = route;
  if (screen !== 'session' && session) {
    session = undefined;
    releaseWakeLock();
  }
  if (menuOpen) closeMenuForNavigation();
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
  byId('preview-title').textContent = routine.edited && !routine.defaultName ? routine.name : t(routine.name);
  byId('preview-time').textContent = routineDuration(routine) + ' · ' + t('includes changeovers') + ' · ' + t('plus initial preparation') + ' · ' + t('Bodyweight');
  const sections = [];
  let list;
  let position;
  for (const hold of routine.holds) {
    if (hold.side === 'Right') continue;
    if (hold.position !== position) {
      position = hold.position;
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = t(position === 'standing' ? 'Standing' : 'Lying down');
      list = document.createElement('ul');
      section.append(heading, list);
      sections.push(section);
    }
    const duration = hold.seconds + ' ' + t(hold.side ? 'sec per side' : 'sec');
    list.append(stretchRow(hold, duration));
  }
  byId('sequence').replaceChildren(...sections);
  show('preview', 'preview-title', 'home', () => openPreview(routine), 'preview-' + routine.minutes);
}

function stretchRow(hold, detail, fromLibrary = false) {
  const row = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stretch-row';
  const description = document.createElement('span');
  description.textContent = detail;
  const arrow = document.createElement('span');
  arrow.textContent = t('→');
  arrow.setAttribute('aria-hidden', 'true');
  button.append(movementName(hold), description, arrow);
  const picture = illustration(document, 'stretch-' + hold.pose);
  if (picture) button.append(picture);
  button.addEventListener('click', () => openStretchCard(hold, detail, fromLibrary));
  row.append(button);
  return row;
}

function renderLibrary() {
  const entries = stretchesFor(byId('library-type').value);
  byId('library-count').textContent = entries.length + ' ' + t(entries.length === 1 ? 'movement' : 'movements');
  byId('library-list').replaceChildren(...entries.map(hold => {
    const position = { lying: 'Lying down', standing: 'Standing', floor: 'On the floor' }[hold.position];
    const detail = hold.type === 'Stretch' ? t(position) : t(hold.type) + ' · ' + t(position);
    return stretchRow(hold, detail, true);
  }));
}

function openStretchCard(hold, detail, fromLibrary) {
  inspectedStretch = hold;
  byId('stretch-note').value = fitness?.setupNote?.('stretch-' + hold.pose) ?? '';
  byId('stretch-note-status').textContent = '';
  librarySteps = undefined;
  byId('stretch-title').textContent = movementName(hold);
  byId('stretch-duration').textContent = !fromLibrary && hold.side ? detail + ' · ' + t('Left side shown') : detail;
  byId('close-stretch').textContent = t(fromLibrary ? 'Back to library' : 'Back to routine');
  byId('close-stretch').classList.toggle('primary', !fromLibrary);
  byId('library-timer').hidden = !fromLibrary;
  byId('hold-side-label').hidden = !hold.side;
  byId('hold-side-phase').hidden = !hold.side;
  byId('hold-duration-label').textContent = t(hold.side ? 'Duration per side' : 'Duration');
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
  byId('stretch-cue').textContent = movementCue(inspectedStretch, shown, sideCue(inspectedStretch.cue, shown));
  paintPose({ ...inspectedStretch, side: shown }, byId('stretch-figure'));
}

function paintPose(step, canvas = figure) {
  const image = byId(canvas === figure ? 'session-art' : 'stretch-art');
  canvas.hidden = paintIllustration(image, 'stretch-' + step.pose, movementName(step));
  if (!canvas.hidden) drawPose(canvas, step.pose, step.side, step.position !== 'standing');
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
  const status = t(finished ? 'Timer complete' : holdTimer && !holdRunning ? 'Paused' : '');
  if (byId('hold-status').textContent !== status) byId('hold-status').textContent = status;
  const phase = t(step?.name ?? (step?.side ? step.side + ' side' : ''));
  if (byId('hold-side-phase').textContent !== phase) byId('hold-side-phase').textContent = phase;
  byId('hold-toggle').textContent = t(finished ? 'Start again' : holdRunning ? 'Pause' : holdTimer ? 'Resume' : 'Start timer');
  duration.disabled = Boolean(holdTimer && !finished);
  byId('hold-side').disabled = duration.disabled;
  if (finished) {
    holdTimer = undefined;
    releaseWakeLock();
  }
}

let presetReview;
let presetRun;
// QA-005. Persist only measured progress. An interrupted timer resumes paused.
const presetDraftKey = 'move-preset-workout-v1';
let presetDraft;
try {
  const saved = JSON.parse(localStorage.getItem(presetDraftKey) ?? 'null');
  if (saved?.run?.routine?.steps?.length && Array.isArray(saved.run.rounds)) presetDraft = saved;
} catch { /* Leave invalid local data intact. */ }

function savePresetDraft(next) {
  try {
    localStorage.setItem(presetDraftKey, JSON.stringify(next));
    presetDraft = next;
    byId('preset-recovery').hidden = !next;
  } catch {
    byId('preset-recovery-status').textContent = t('Could not save. Check that browser storage is available and try again.');
  }
}

function checkpointPreset(state) {
  const snapshot = { index: state.index, seconds: state.seconds, skipped: session.skipped, skippedByStep: [...session.skippedByStep] };
  if (presetDraft?.position && JSON.stringify(snapshot) === JSON.stringify(presetDraft.position)) return;
  savePresetDraft({ run: presetRun, position: snapshot });
}

function partialPresetRounds(saved) {
  const { run, position } = saved;
  if (!position) return run.rounds;
  const holds = run.routine.steps.flatMap((step, index) => {
    if (step.kind !== 'hold' || index > position.index) return [];
    const remaining = index === position.index ? position.seconds : 0;
    const seconds = step.seconds - remaining - (new Map(position.skippedByStep).get(index) ?? 0);
    return seconds > 0 ? [{ movement: 'stretch-' + step.pose, seconds, ...(step.side ? { side: step.side } : {}) }] : [];
  });
  return holds.length ? [...run.rounds, holds] : run.rounds;
}

byId('resume-preset').onclick = () => {
  if (!presetDraft) return;
  presetRun = presetDraft.run;
  if (presetDraft.position) startRoutine(presetRun.routine, true, presetDraft.position);
  else {
    presetReview = presetRun;
    renderPresetReview();
  }
};
byId('save-preset-partial').onclick = () => {
  if (!presetDraft) return;
  const { run } = presetDraft;
  const rounds = partialPresetRounds(presetDraft);
  const seconds = rounds.flat().reduce((sum, hold) => sum + hold.seconds, 0);
  const name = run.routine.edited && !run.routine.defaultName ? run.routine.name : undefined;
  if (!seconds || fitness.logPreset(run.id, run.routine.minutes, seconds, name, rounds)) {
    savePresetDraft(null);
    byId('today-status').textContent = t(seconds ? 'Workout saved.' : 'No exercises were logged this time.');
  }
};
byId('discard-preset').onclick = () => {
  if (window.confirm(t('Discard this unfinished workout?'))) savePresetDraft(null);
};


function finish(completed) {
  const { routine, skipped, skippedByStep } = session;
  session = undefined;
  releaseWakeLock();
  if (completed) {
    const holds = routine.steps.flatMap((step, index) => {
      const seconds = step.seconds - (skippedByStep.get(index) ?? 0);
      if (step.kind !== 'hold' || seconds <= 0) return [];
      return [{ movement: 'stretch-' + step.pose, seconds, ...(step.side ? { side: step.side } : {}), name: displayName(step) }];
    });
    presetRun.rounds.push(holds);
    presetRun.skipped += skipped;
    presetRun.seconds += routineSeconds(routine) - skipped;
    presetReview = presetRun;
    savePresetDraft({ run: presetRun });
    renderPresetReview();
  } else {
    if (!partialPresetRounds(presetDraft ?? { run: presetRun }).some(round => round.length)) savePresetDraft(null);
    if (browserHistory?.state?.moveDepth > 0) goBack();
    else openPreview(routine);
  }
}
function renderPresetReview() {
    byId('finished-title').textContent = t('Round finished');
    byId('finished-routine').textContent = routineName(presetRun.routine);
    byId('finished-time').textContent = formatTime(presetRun.seconds);
    byId('finished-message').textContent = t('Review your workout.');
    const rows = presetRun.rounds.flatMap((round, index) => round.map(hold => {
      const row = document.createElement('li');
      row.textContent = (presetRun.rounds.length > 1 ? t('Round') + ' ' + (index + 1) + ' · ' : '') + (hold.name ?? hold.movement) + ' · ' + formatTime(hold.seconds);
      return row;
    }));
    byId('finished-holds').replaceChildren(...rows);
    byId('finished-holds-heading').hidden = !rows.length;
    byId('preset-round-actions').hidden = byId('preset-rest-panel').hidden = false;
    byId('preset-rest-panel').open = false;
    byId('preset-return').hidden = byId('undo-preset').hidden = true;
    byId('preset-log-status').textContent = '';
    show('finished', 'finished-title', 'home');
}


byId('preset-finish').addEventListener('click', () => {
  if (!presetReview) return;
  fitness?.stopRest?.();
  const { routine, id, rounds, skipped } = presetReview;
  const seconds = rounds.flat().reduce((total, hold) => total + hold.seconds, 0);
  const name = routine.edited && !routine.defaultName ? routine.name : undefined;
  if (fitness?.logPreset(id, routine.minutes, seconds, name, rounds) === false) return;
  presetReview = presetRun = undefined;
  savePresetDraft(null);
  byId('finished-title').textContent = t(skipped ? 'Routine finished' : 'Routine complete');
  byId('finished-message').textContent = t(seconds ? 'Well done!' : 'No exercises were logged this time.');
  byId('preset-round-actions').hidden = byId('preset-rest-panel').hidden = true;
  byId('preset-return').hidden = false;
  byId('finished-title').focus();
});
byId('preset-repeat').addEventListener('click', () => {
  if (!presetReview) return;
  fitness?.stopRest?.();
  presetReview = undefined;
  startRoutine(presetRun.routine, true);
});

function render(withChime = false) {
  if (!session) return;
  const state = session.timer.read();
  const step = session.routine.steps[state.index];
  const previous = session.routine.steps[session.shown];
  if (withChime && previous?.kind === 'hold' && state.index !== session.shown) {
    playChime(true);
  } else if (withChime && previous?.kind === 'change' && step?.kind === 'hold' && state.index !== session.shown) {
    playChime();
  } else if (withChime && step && state.running && state.seconds >= 1 && state.seconds <= 3
      && (session.shown !== state.index || session.lastSecond !== state.seconds)) {
    playChime();
  }
  session.lastSecond = state.seconds;
  if (!step) {
    finish(true);
    return;
  }
  checkpointPreset(state);
  session.running = state.running;
  if (session.shown !== state.index) {
    session.shown = state.index;
    const following = session.routine.steps[state.index + 1];
    const nextHold = session.routine.steps[state.index + (step.kind === 'hold' ? 2 : 1)];
    byId('step-title').textContent = displayName(step);
    byId('cue').textContent = movementCue(step, step.side, sideCue(step.cue, step.side));
    const note = fitness?.setupNote?.('stretch-' + step.pose);
    const number = session.routine.holds.slice(0, Math.floor(state.index / 2) + 1).filter(hold => hold.side !== 'Right').length;
    const total = session.routine.holds.filter(hold => hold.side !== 'Right').length;
    byId('session-exercise-progress').textContent = t('Exercise') + ' ' + number + t(' of ') + total;
    byId('session-setup-note').textContent = note ?? '';
    byId('session-setup-note').hidden = !note;
    byId('next').hidden = step.kind !== 'hold';
    const nextLabel = nextHold ? displayName(nextHold) : t('Finish');
    byId('next').textContent = t('Next: ') + nextLabel
      + (following?.name === 'Switch sides' ? ' · ' + t('switch sides') : '');
    paintPose(step);
  }
  const phase = t(state.running ? (step.kind === 'hold' ? 'Hold' : step.name) : 'Paused');
  if (byId('phase').textContent !== phase) byId('phase').textContent = phase;
  const countdown = formatTime(state.seconds);
  if (byId('countdown').textContent !== countdown) byId('countdown').textContent = countdown;
  const elapsed = session.elapsed[state.index] + step.seconds - state.seconds;
  byId('progress').value = elapsed / session.total;
  byId('pause').setAttribute('aria-label', t(state.running ? 'Pause' : 'Resume'));
  byId('pause-symbol').setAttribute('href', state.running ? '#i-pause' : '#i-play');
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

for (const [id, value] of [['theme', 'dark'], ['theme-light', 'light']]) {
  byId(id).addEventListener('click', () => {
    dark = value === 'dark';
    saveSetting('theme', value);
    paintTheme();
  });
}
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
function chooseScheme(value) {
  scheme = value;
  byId('scheme').value = value;
  saveSetting('scheme', scheme);
  paintTheme();
}
byId('scheme').addEventListener('change', event => chooseScheme(event.target.value));
for (const button of document.querySelectorAll('[data-accent]')) {
  button.addEventListener('click', () => chooseScheme(button.dataset.accent));
}
for (const area of areas) {
  const option = document.createElement('option');
  option.value = area;
  option.textContent = t(area);
  byId('library-type').append(option);
}
byId('library-type').addEventListener('change', renderLibrary);
function openLibrary() {
  renderLibrary();
  show('library', 'library-title');
}
byId('browse-library').addEventListener('click', () => fitness?.openLibrary?.());
const menu = byId('menu-dialog');
let menuOpen = false;
function paintMenu(open) {
  menuOpen = open;
  menu.classList.toggle('open', open);
  menu.inert = !open;
  byId('open-menu').setAttribute('aria-expanded', String(open));
  byId('menu-icon').setAttribute('d', open ? 'M6 6l12 12M18 6 6 18' : 'M3 6h18M3 12h18M3 18h18');
}
paintMenu(false);
byId('open-menu').onclick = () => {
  if (menuOpen) {
    if (browserHistory?.state?.moveMenu) goBack();
    else paintMenu(false);
    return;
  }
  if (browserHistory) {
    const current = browserHistory.state;
    browserHistory.pushState({ ...current, moveMenu: true }, '');
  }
  paintMenu(true);
};
function closeMenuForNavigation() {
  if (!menuOpen) return;
  paintMenu(false);
  if (browserHistory?.state?.moveMenu) {
    const { moveMenu, ...state } = browserHistory.state;
    browserHistory.replaceState(state, '');
  }
}
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape') { byId('open-menu').onclick(); byId('open-menu').focus(); }
});
for (const [source, target] of Object.entries({
  'menu-routines': 'quick-stretch', 'menu-activity': 'quick-cardio', 'menu-weight': 'quick-weight',
  'menu-steps': 'open-steps', 'menu-settings': 'options', 'home-progress': 'nav-progress',
})) {
  byId(source).onclick = () => {
    closeMenuForNavigation();
    byId(target).click();
  };
}
for (const id of ['nav-home', 'browse-library', 'nav-history', 'nav-progress', 'options']) {
  byId(id).addEventListener('click', closeMenuForNavigation, true);
}
byId('menu-about').onclick = () => {
  closeMenuForNavigation();
  show('about', 'about-move');
};
byId('about-back').onclick = () => {
  if (browserHistory?.state?.moveDepth > 0) goBack();
  else homeView();
};
byId('home-library').onclick = () => fitness?.openLibrary?.();
byId('stretch-library').addEventListener('click', () => fitness?.openLibrary?.());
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
byId('stretch-note-save').addEventListener('click', () => {
  if (inspectedStretch && fitness?.saveSetupNote?.('stretch-' + inspectedStretch.pose, byId('stretch-note').value)) {
    byId('stretch-note-status').textContent = t('Setup note saved.');
  }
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
    title.textContent = routine.edited && !routine.defaultName ? routine.name : t(routine.name);
    const duration = document.createElement('span');
    duration.className = 'routine-meta';
    const exerciseCount = routine.holds.filter(hold => hold.side !== 'Right').length;
    duration.textContent = '≈ ' + routineDuration(routine) + ' · ' + exerciseCount + ' ' + t('exercises') + ' · ' + t('Stretch') + ' · ' + t('Low');
    const arrow = document.createElement('span');
    arrow.textContent = t('→');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(title, duration, arrow);
    const picture = illustration(document, 'stretch-' + routine.holds[0]?.pose);
    if (picture) button.append(picture);
    button.addEventListener('click', () => openPreview(routine));
    const card = document.createElement('div');
    card.className = 'soft-routine';
    const actions = document.createElement('div');
    actions.className = 'routine-card-actions';
    for (const [label, icon, action] of [
      ['Start', 'play', () => startRoutine(routine)],
      ['Edit routine', 'edit', () => fitness?.editPreset(routine)],
    ]) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'soft-icon';
      control.setAttribute('aria-label', t(label));
      control.title = t(label);
      control.innerHTML = '<svg aria-hidden="true" class="ui-icon"><use href="#i-' + icon + '"/></svg>';
      control.addEventListener('click', action);
      actions.append(control);
    }
    card.append(button, actions);
    container.append(card);
  }
}
renderPresets();
document.querySelectorAll('[data-home]').forEach(button => {
  button.addEventListener('click', () => show('home', 'home-title'));
});
function openStretch() {
  fitness?.refreshRoutineBrowser?.();
  show('stretch', 'stretch-presets-title', 'home');
}
document.querySelectorAll('[data-stretch]').forEach(button => button.addEventListener('click', openStretch));
function startRoutine(routine, anotherRound = false, restored) {
  if (!anotherRound && presetDraft) { byId('resume-preset').onclick(); return; }
  if (!anotherRound) presetRun = { routine, id: crypto.randomUUID(), rounds: [], skipped: 0, seconds: 0 };
  selected = routine;
  unlockAudio();
  let total = 0;
  const elapsed = selected.steps.map(step => {
    const previous = total;
    total += step.seconds;
    return previous;
  });
  session = { routine: selected, timer: createTimer(selected.steps), elapsed, total, shown: -1, skipped: 0, skippedByStep: new Map() };
  byId('session-name').textContent = routineName(selected);
  if (restored) {
    session.timer.restartAt(restored.index, restored.seconds);
    session.skipped = restored.skipped;
    session.skippedByStep = new Map(restored.skippedByStep);
    savePresetDraft({ run: presetRun, position: restored });
  } else {
    savePresetDraft({ run: presetRun });
    session.timer.resume();
  }
  render();
  show('session', 'step-title', 'home', () => openPreview(routine));
  keepAwake();
}
byId('start').addEventListener('click', () => startRoutine(selected));
byId('share-preset').addEventListener('click', () => fitness?.exportPreset?.(selected));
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
byId('previous').addEventListener('click', () => {
  if (!session) return;
  const state = session.timer.read();
  const index = Math.max(0, state.index % 2 ? state.index - 3 : state.index - 2);
  if (index === state.index) return;
  for (const [step, seconds] of session.skippedByStep) {
    if (step < index) continue;
    session.skipped -= seconds;
    session.skippedByStep.delete(step);
  }
  session.timer.restartAt(index);
  session.shown = -1;
  render();
});
byId('skip').addEventListener('click', () => {
  const state = session.timer.read();
  session.skipped += state.seconds;
  session.skippedByStep.set(state.index, state.seconds);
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
fitness = initFitness({ show, unlockAudio, playChime, renderPresets, startPreset: startRoutine, openStretch,
  getPreferences(all = false) {
    if (all) return { theme: dark ? 'dark' : 'light', scheme, chime: chime ? 'on' : 'off', language: languagePreference() };
    return Object.fromEntries(['theme', 'scheme', 'chime', 'language'].map(key => [key, readSetting(key)]).filter(([, value]) => value != null));
  },
  applyPreferences(preferences = {}) {
    for (const [key, value] of Object.entries(preferences)) saveSetting(key, value);
    dark = (readSetting('theme') ?? (dark ? 'dark' : 'light')) === 'dark';
    scheme = readSetting('scheme') ?? scheme;
    chime = (readSetting('chime') ?? (chime ? 'on' : 'off')) === 'on';
    byId('scheme').value = scheme;
    byId('language').value = languagePreference();
    paintTheme();
    paintSound();
  },
});
if (presetDraft && fitness.hasEntry?.(presetDraft.run.id)) savePresetDraft(null);
byId('preset-recovery').hidden = !presetDraft;
byId('language').value = languagePreference();
byId('apply-language').onclick = () => {
  if (session || presetReview || holdRunning || byId('stretch-card').open || !fitness.canReload()) {
    byId('language-status').textContent = t('Finish or save your current session before changing language.');
    return;
  }
  saveSetting('language', byId('language').value);
  fitness.finishSetup?.();
  window.location.reload();
};
if (fitness.needsSetup?.()) {
  byId('personalisation-intro').hidden = false;
  fitness.loadOptions();
  byId('options-card').showModal();
}
byId('options-card').addEventListener('close', () => {
  if (!byId('personalisation-intro').hidden) {
    byId('personalisation-intro').hidden = true;
    fitness.finishSetup?.();
  }
});

if ('serviceWorker' in navigator) {
  let registration;
  let applying = false;
  let dismissedWorker;
  const canUpdate = () => !session && !presetReview && !holdRunning && !byId('stretch-card').open && fitness.canReload();
  const message = text => {
    byId('update-status').textContent = t(text);
    byId('update-notice').textContent = t(text);
  };
  const ready = () => {
    byId('apply-update').hidden = false;
    byId('update-banner').hidden = registration.waiting === dismissedWorker || !canUpdate();
    byId('update-notice').textContent = t('An update is ready in Settings.');
    message('A new version is ready.');
  };
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(result => {
    registration = result;
    if (registration.waiting) ready();
    check();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) ready();
      });
    });
  }).catch(error => console.warn('Offline setup failed.', error));
  const check = async (manual = false) => {
    if (!registration) { if (manual) message('Update service is unavailable. Try again online.'); return; }
    try {
      await registration.update();
      if (registration.waiting) { ready(); return; }
      if (!manual) return;
      const worker = registration.installing;
      if (!worker) { message('Move is up to date.'); return; }
      message('Preparing the update…');
      const report = () => {
        if (worker.state === 'installed' && registration.waiting) ready();
        else if (worker.state === 'redundant') message('The update could not be installed. Your current version is still available.');
        else if (worker.state === 'activated') message('Move is up to date.');
      };
      worker.addEventListener('statechange', report);
      report();
    } catch { if (manual) message('Could not check for updates. Check your connection.'); }
  };
  byId('check-update').onclick = () => check(true);
  byId('update-later').onclick = () => {
    dismissedWorker = registration?.waiting;
    byId('update-banner').hidden = true;
  };
  byId('update-now').onclick = () => byId('apply-update').onclick();
  byId('apply-update').onclick = () => {
    if (!canUpdate()) {
      message('Finish or save your current session before updating.');
      return;
    }
    if (!registration?.waiting) { message('Close and reopen Move to load the latest version.'); return; }
    applying = true;
    registration.waiting.postMessage({ type: 'APPLY_UPDATE' });
  };
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'UPDATE_BLOCKED') {
      applying = false;
      message('Close other Move windows and try again.');
    }
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!applying) return;
    if (!canUpdate()) {
      applying = false;
      message('Close and reopen Move to load the latest version.');
    } else window.location.reload();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', () => check());
  setInterval(() => { if (!document.hidden) check(); }, 60000);
} else {
  byId('check-update').disabled = true;
}
