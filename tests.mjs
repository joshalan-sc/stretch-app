import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { routines, holdSteps, sideCue } from './routines.js';
import { movements, mergeBackup, readBackup, activityTypes, presetTypes, localDay, addActivity } from './fitness-data.js';
import { exercises, swapGroups } from './exercises.js';
import { exercisePoses } from './exercise-poses.js';
import { measurementPoints, timedActivityByDay, valueScale } from './progress-charts.js';
import { areas, stretches, stretchesFor } from './library.js';
import { createTimer } from './timer.js';

for (const [index, expected] of [300, 600, 900].entries()) {
  const { minutes, holds, steps } = routines[index];

  test(minutes + ' minute preset totals and transitions', () => {
    assert.equal(steps.reduce((sum, step) => sum + step.seconds, 0), expected);
    assert.equal(steps.length, holds.length * 2 - 1);
    assert.ok(holds.filter(hold => hold.seconds === 30).length > holds.length / 2);
    const floor = holds.findIndex(hold => hold.position === 'lying');
    assert.ok(floor > 0);
    assert.ok(holds.slice(floor).every(hold => hold.position === 'lying'));
    assert.equal(steps.filter(step => step.name === 'Move to the floor').length, 1);
    steps.forEach((step, index) => {
      if (index % 2 === 0) {
        assert.equal(step.kind, 'hold');
        return;
      }
      const previous = steps[index - 1];
      const next = steps[index + 1];
      assert.equal(step.kind, 'change');
      assert.equal(step.seconds, 5);
      assert.equal(step.pose, next.pose);
      assert.equal(step.side, next.side);
      if (next.side === 'Right') {
        assert.equal(step.name, 'Switch sides');
        assert.equal(previous.side, 'Left');
        assert.equal(previous.pose, next.pose);
      } else {
        assert.equal(step.name, previous.position === next.position ? 'Get ready' : 'Move to the floor');
      }
    });
  });

  test(minutes + ' minute preset finishes at the advertised time', () => {
    let time = 0;
    const timer = createTimer(steps, () => time);
    timer.resume();
    time = expected * 1000 - 1;
    assert.deepEqual(timer.read(), { index: steps.length - 1, seconds: 1, running: true });
    time += 1;
    assert.deepEqual(timer.read(), { index: steps.length, seconds: 0, running: false });
  });
}

test('pause holds the current position through time away, then resumes from it', () => {
  let time = 0;
  const timer = createTimer(routines[0].steps, () => time);
  timer.resume();
  time = 12000;
  timer.pause();
  time += 90000;
  assert.deepEqual(timer.read(), { index: 0, seconds: 18, running: false });
  timer.resume();
  time += 18000;
  assert.deepEqual(timer.read(), { index: 1, seconds: 5, running: true });
});

test('skip gives the following phase its full time and preserves pause', () => {
  let time = 0;
  const timer = createTimer(routines[0].steps, () => time);
  timer.resume();
  time += 1600;
  timer.skip();
  assert.deepEqual(timer.read(), { index: 1, seconds: 5, running: true });
  timer.pause();
  timer.skip();
  time += 50000;
  assert.deepEqual(timer.read(), { index: 2, seconds: 25, running: false });
});

test('worker caches the local app shell and serves a GitHub Pages project path offline', async () => {
  const scope = 'https://example.github.io/stretch-app/';
  const files = new Map();
  const listeners = {};
  const cache = {
    async addAll(requests) {
      for (const { url } of requests) {
        assert.ok(url.startsWith(scope));
        files.set(url, await readFile(new URL('./' + url.slice(scope.length), import.meta.url)));
      }
    },
    async match(url) { return files.get(url); },
  };
  const deleted = [];
  runInNewContext(await readFile(new URL('./sw.js', import.meta.url), 'utf8'), {
    self: {
      registration: { scope },
      addEventListener(name, callback) { listeners[name] = callback; },
    },
    caches: {
      async open() { return cache; },
      async keys() { return ['stretch-app:' + scope + ':v0', 'unrelated-cache']; },
      async delete(key) { deleted.push(key); },
    },
    URL, Request,
    fetch() { assert.fail('Unexpected network request while offline'); },
  });
  let task;
  listeners.install({ waitUntil(promise) { task = promise; } });
  await task;
  listeners.activate({ waitUntil(promise) { task = promise; } });
  await task;
  assert.deepEqual(deleted, ['stretch-app:' + scope + ':v0']);
  function offline(url, mode) {
    let response;
    listeners.fetch({
      request: { url, mode, method: 'GET' },
      respondWith(promise) { response = promise; },
    });
    return response;
  }
  assert.match(String(await offline(scope + '?from=home', 'navigate')), /<title>Move<\/title>/);
  for (const file of ['app.js', 'routines.js', 'timer.js', 'poses.js', 'library.js', 'fitness.js', 'fitness-data.js', 'exercises.js', 'exercise-poses.js', 'progress-charts.js', 'style.css']) {
    assert.ok((await offline(scope + file, 'same-origin')).length);
  }
  const manifest = JSON.parse(await offline(scope + 'manifest.webmanifest'));
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const png = await offline(new URL(icon.src, scope).href);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
  }
});

test('library filters by body area and keeps library additions out of presets', () => {
  assert.equal(stretchesFor('All').length, 26);
  assert.equal(new Set(stretches.map(stretch => stretch.pose)).size, stretches.length);
  const presetPoses = new Set(routines.flatMap(routine => routine.holds.map(hold => hold.pose)));
  for (const area of areas.slice(1)) {
    const matches = stretchesFor(area);
    assert.ok(matches.length);
    assert.ok(matches.every(stretch => stretch.tags.includes(area)));
  }
  assert.ok(stretchesFor('Ankles').some(stretch => stretch.type === 'Mobility' && !presetPoses.has(stretch.pose)));
  assert.ok(stretchesFor('Hamstrings').some(stretch => stretch.pose === 'hamstring'));
  const strength = stretchesFor('Strength');
  assert.equal(strength.length, 4);
  assert.ok(strength.every(stretch => stretch.type === 'Strength' && !presetPoses.has(stretch.pose)));
});

test('fitness backup round trips and merges without duplicating activity or overwriting local edits', () => {
  const date = '2026-12-10T12:00:00.000Z';
  const first = readBackup({
    version: 1,
    entries: [
      { id: 'set-1', date, movement: 'floorPress', sets: 3, reps: 8, kg: 8.5 },
      { id: 'ride-1', date, movement: 'cycling', seconds: 900 },
      { id: 'weight-1', date, movement: 'bodyweight', kg: 76.2 },
    ],
    routines: [{ id: 'routine-1', name: 'Evening', items: ['pushup', 'stretch-reach', 'stretch-frontPlank'] }],
  });
  assert.deepEqual(first.steps, {});
  const restored = readBackup(JSON.parse(JSON.stringify(first)));
  assert.deepEqual(restored, first);
  const local = { ...first, routines: [{ ...first.routines[0], name: 'Updated evening' }] };
  assert.deepEqual(mergeBackup(local, restored), local);
  assert.deepEqual(mergeBackup(
    { ...local, steps: { '2026-12-10': 8100 } },
    { ...restored, steps: { '2026-12-10': 6420, '2026-12-09': 5000 } },
  ).steps, { '2026-12-10': 8100, '2026-12-09': 5000 });
  assert.throws(() => readBackup({ ...first, entries: [{ ...first.entries[0], reps: -1 }] }), /invalid activity/);
  assert.throws(() => readBackup({ ...first, routines: [{ ...first.routines[0], items: ['missing'] }] }), /invalid routine/);
  assert.equal(new Set(movements.map(movement => movement.id)).size, movements.length);
});

test('fitness controls handle activity, steps, preset undo, a mixed routine, and session swaps', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const nodes = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, makeNode()]));
  const storage = new Map();
  let latestScreen;
  let id = 0;
  let time = 0;
  let tick;
  class TestDate extends Date {
    static now() { return time; }
  }
  function makeNode() {
    return {
      value: '', children: [], events: {}, classList: { toggle() {} },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, callback) { this.events[name] = callback; },
      setAttribute() {},
      showModal() { this.open = true; },
      close() { this.open = false; this.events.close?.(); },
      reset() {},
      checkValidity() { return true; },
    };
  }
  const get = name => {
    assert.ok(nodes.has(name), 'Missing HTML element ' + name);
    return nodes.get(name);
  };
  const model = await readFile(new URL('./fitness.js', import.meta.url), 'utf8');
  const plotted = [];
  const { initFitness } = runInNewContext(model.replace(/^import .*;$/gm, '').replace('export function', 'function')
    + '\n({ initFitness });', {
    movements, readBackup, mergeBackup, activityTypes, presetTypes, localDay, addActivity,
    createTimer: steps => createTimer(steps, () => time), exercisePoses, drawPose() {}, holdSteps, sideCue, swapGroups,
    measurementPoints, timedActivityByDay, drawProgressChart(canvas, points, options) { plotted.push({ points, options }); },
    document: { getElementById: get, createElement: makeNode, querySelectorAll: () => [], addEventListener() {} },
    Date: TestDate, window: { addEventListener() {} }, setInterval(callback) { tick = callback; }, crypto: { randomUUID: () => String(++id) },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    Option: function (label, value) { Object.assign(this, { label, value }); },
  });
  const fitness = initFitness({ show: screen => { latestScreen = screen; }, unlockAudio() {}, playChime() {} });
  get('browse-fitness').events.click();
  assert.equal(latestScreen, 'fitness');
  assert.ok(get('exercise-list').children.some(row => /Push-up/.test(row.textContent)));
  get('custom-name').value = 'Morning';
  for (const movement of ['pushup', 'stretch-side']) {
    get('custom-movement').value = movement;
    get('custom-add').onclick();
  }
  const event = { preventDefault() {}, target: { reset() {} } };
  get('routine-form').onsubmit(event);
  get('custom-list').children[0].children[2].children[0].events.click();
  assert.equal(get('exercise-title').textContent, 'Push-up');
  assert.equal(get('exercise-pose-label-1').textContent, 'Lowered');
  assert.equal(get('exercise-pose-label-2').textContent, 'Raised');
  assert.equal(get('exercise-second-frame').hidden, false);
  get('exercise-swap').value = 'kneePushup';
  get('exercise-swap').onchange();
  assert.equal(get('exercise-title').textContent, 'Knee push-up');
  get('exercise-sets').value = '2';
  get('exercise-reps').value = '10';
  get('exercise-form').onsubmit(event);
  assert.equal(get('exercise-title').textContent, 'Side reach');
  assert.equal(get('exercise-second-frame').hidden, true);
  assert.equal(get('exercise-side').value, 'Both');
  get('exercise-seconds').value = '30';
  get('exercise-timer-toggle').onclick();
  assert.equal(get('exercise-side-phase').textContent, 'Left side');
  time += 30000;
  tick();
  assert.equal(get('exercise-side-phase').textContent, 'Switch sides');
  assert.equal(get('exercise-clock').textContent, '0:05');
  time += 5000;
  tick();
  assert.equal(get('exercise-side-phase').textContent, 'Right side');
  time += 30000;
  tick();
  get('exercise-form').onsubmit(event);
  assert.equal(get('exercise-card').open, false);
  get('manual-cycling').onclick();
  get('activity-minutes').value = '15';
  get('activity-form').onsubmit(event);
  get('activity-form').onsubmit(event);
  get('bodyweight-value').value = '76.2';
  get('bodyweight-form').onsubmit(event);
  const saved = readBackup(JSON.parse(storage.get('stretch-fitness-v1')));
  assert.deepEqual(saved.entries.map(entry => entry.movement), ['kneePushup', 'stretch-side', 'cycling', 'bodyweight']);
  assert.deepEqual(saved.routines[0].items, ['pushup', 'stretch-side']);
  assert.equal(saved.entries[1].side, 'Both');
  assert.equal(saved.entries[1].seconds, 60);
  assert.equal(saved.entries[2].seconds, 900);
  assert.equal(saved.entries[3].kg, 76.2);
  assert.ok(plotted.some(chart => chart.options.trend && chart.points[0].value === 76.2));
  assert.ok(plotted.some(chart => chart.options.daily && chart.points[0].value === 16));
  get('exercise-list').children.find(row => /^Knee push-up/.test(row.textContent)).events.click();
  assert.match(get('exercise-last').textContent, /2 × 10 reps/);
  get('exercise-close').onclick();
  get('quick-activity').onclick();
  assert.equal(get('activity-date').value, localDay());
  get('activity-date').value = '2026-01-19';
  get('activity-type').value = 'football';
  get('activity-minutes').value = '';
  get('activity-note').value = 'With friends';
  get('activity-form').onsubmit(event);
  get('open-steps').onclick();
  assert.equal(get('steps-total').value, '');
  get('steps-total').value = '6420';
  get('steps-form').onsubmit(event);
  get('open-steps').onclick();
  assert.equal(get('steps-total').value, '6420');
  get('steps-total').value = '8100';
  get('steps-form').onsubmit(event);
  fitness.logPreset('completed-preset', 5, 300);
  fitness.logPreset('completed-preset', 5, 300);
  const updated = () => readBackup(JSON.parse(storage.get('stretch-fitness-v1')));
  assert.deepEqual(updated().steps, { [localDay()]: 8100 });
  assert.equal(updated().entries.filter(entry => entry.movement === 'preset-5').length, 1);
  const football = updated().entries.find(entry => entry.movement === 'football');
  assert.equal(football.day, '2026-01-19');
  assert.equal(football.note, 'With friends');
  assert.equal(football.seconds, undefined);
  get('undo-preset').onclick();
  assert.equal(updated().entries.some(entry => entry.movement === 'preset-5'), false);
  for (const side of ['Left', 'Right']) {
    get('exercise-list').children.find(row => /^Knee side plank/.test(row.textContent)).events.click();
    get('exercise-side').value = side;
    get('exercise-side').onchange();
    get('exercise-seconds').value = '10';
    get('exercise-timer-toggle').onclick();
    assert.equal(get('exercise-side-phase').textContent, side + ' side');
    assert.match(get('exercise-cue').textContent, new RegExp('your ' + side.toLowerCase()));
    time += 10000;
    tick();
    assert.equal(get('exercise-timer-toggle').textContent, 'Start again');
    get('exercise-form').onsubmit(event);
    assert.equal(updated().entries.at(-1).side, side);
    assert.equal(updated().entries.at(-1).seconds, 10);
  }
  get('ride-toggle').onclick();
  time += 15000;
  get('ride-save').onclick();
  get('ride-save').onclick();
  assert.deepEqual(updated().entries.filter(entry => entry.movement === 'cycling').map(entry => entry.seconds), [900, 15]);
});

test('progress charts keep irregular measurement dates and group timed activity by local day', () => {
  const entries = [
    { date: new Date(2026, 11, 18, 8).toISOString(), kg: 76.2, seconds: 900 },
    { date: new Date(2026, 11, 1, 8).toISOString(), kg: 77.1, seconds: 600 },
    { date: new Date(2026, 11, 1, 17).toISOString(), seconds: 300 },
    { date: new Date(2026, 11, 3, 8).toISOString(), kg: 76.9 },
  ];
  const points = measurementPoints(entries, entry => entry.kg);
  assert.deepEqual(points.map(point => point.value), [77.1, 76.9, 76.2]);
  assert.deepEqual(points.map(point => new Date(point.time).getDate()), [1, 3, 18]);
  const scale = valueScale(points, true);
  assert.ok(scale.low > 70 && scale.low < 76.2 && scale.high > 77.1);
  assert.equal(valueScale(points, false).low, 0);
  const daily = timedActivityByDay(entries);
  assert.deepEqual(daily.map(point => [new Date(point.time).getDate(), point.value]), [[1, 15], [18, 15]]);
});

test('every rep-based exercise has distinct endpoints and holds have one frame', () => {
  for (const exercise of exercises) {
    const poses = exercisePoses[exercise.id];
    assert.equal(poses.length, exercise.mode === 'reps' ? 2 : 1, exercise.name);
    if (poses.length === 2) assert.notDeepEqual(poses[0][1].joints, poses[1][1].joints, exercise.name);
  }
});

test('theme, color scheme and chime controls restore and save their preferences', async () => {
  const elements = new Map();
  function element() {
    const node = {
      style: {}, dataset: {}, attributes: {}, handlers: {}, children: [],
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      focus() {},
      setAttribute(name, value) { this.attributes[name] = String(value); },
      addEventListener(name, callback) { this.handlers[name] = callback; },
    };
    return node;
  }
  const root = element();
  const meta = element();
  let time = 0;
  let tick;
  let sessionId = 0;
  const completed = [];
  const tones = [];
  class AudioContext {
    state = 'running';
    currentTime = 0;
    resume() { return Promise.resolve(); }
    createOscillator() {
      return { frequency: {}, connect: gain => gain, start() {}, stop: duration => tones.push(duration) };
    }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
  }
  const storage = new Map([['stretch-theme', 'dark'], ['stretch-chime', 'on']]);
  function byId(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  const app = await readFile(new URL('./app.js', import.meta.url), 'utf8');
  runInNewContext(app.replace(/^import .*;$/gm, ''), {
    routines, areas, stretchesFor, holdSteps, sideCue,
    initFitness: () => ({ renderToday() {}, redrawCharts() {}, logPreset: (...entry) => completed.push(entry) }),
    createTimer: steps => createTimer(steps, () => time), drawPose() {},
    crypto: { randomUUID: () => String(++sessionId) },
    document: {
      documentElement: root, getElementById: byId, createElement: element,
      querySelector: () => meta, querySelectorAll: () => [], addEventListener() {},
    },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    AudioContext, window: { AudioContext, addEventListener() {}, scrollTo() {} }, navigator: {}, setInterval(callback) { tick = callback; },
    matchMedia: () => ({ matches: false }),
  });
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(byId('theme').attributes['aria-pressed'], 'true');
  assert.equal(byId('sound').textContent, 'Chime on');
  byId('theme').handlers.click();
  byId('sound').handlers.click();
  assert.equal(root.dataset.theme, 'light');
  assert.equal(meta.content, '#f2f5fb');
  assert.equal(storage.get('stretch-theme'), 'light');
  assert.equal(byId('theme').attributes['aria-pressed'], 'false');
  assert.equal(byId('sound').textContent, 'Chime off');
  assert.equal(storage.get('stretch-chime'), 'off');
  byId('scheme').handlers.change({ target: { value: 'plum' } });
  assert.equal(root.dataset.scheme, 'plum');
  assert.equal(root.dataset.theme, 'light');
  assert.equal(storage.get('stretch-scheme'), 'plum');
  byId('theme').handlers.click();
  assert.equal(root.dataset.scheme, 'plum');
  assert.equal(meta.content, '#24162b');
  byId('hold-duration').value = '30';
  byId('hold-duration').handlers.change();
  assert.equal(byId('hold-countdown').textContent, '0:30');
  byId('hold-toggle').handlers.click();
  assert.equal(byId('hold-toggle').textContent, 'Pause');
  assert.equal(byId('hold-duration').disabled, true);
  time += 10000;
  byId('hold-toggle').handlers.click();
  assert.equal(byId('hold-countdown').textContent, '0:20');
  assert.equal(byId('hold-toggle').textContent, 'Resume');
  time += 60000;
  tick();
  assert.equal(byId('hold-countdown').textContent, '0:20');
  byId('hold-toggle').handlers.click();
  time += 20000;
  tick();
  assert.equal(byId('hold-status').textContent, 'Timer complete');
  assert.equal(byId('hold-toggle').textContent, 'Start again');
  assert.equal(byId('hold-duration').disabled, false);
  assert.deepEqual(tones, []);
  byId('sound').handlers.click();
  tones.length = 0;
  byId('hold-toggle').handlers.click();
  time += 27000;
  tick();
  tick();
  for (let second = 0; second < 3; second++) {
    time += 1000;
    tick();
  }
  assert.deepEqual(tones, [.18, .18, .18, .36]);
  byId('presets').children[0].handlers.click();
  byId('start').handlers.click();
  byId('end').handlers.click();
  assert.deepEqual(completed, []);
  byId('start').handlers.click();
  time += 300000;
  tick();
  tick();
  assert.deepEqual(completed, [['2', 5, 300]]);
});
