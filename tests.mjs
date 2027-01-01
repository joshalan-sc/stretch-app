import { calendarPeriod } from './progress-charts.js';
import { illustration, illustrationPaths, paintIllustration } from './illustrations.js';
import { rotateSuggestion } from './suggestions.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { createServer } from 'node:http';
import { routines, holdSteps, sideCue, buildRoutine } from './routines.js';
import { movements, mergeBackup, readBackup, activityTypes, activityLabels, presetTypes, localDay, localTime, activeWeight, saveWeight, addActivity, makeRoutineShare, importRoutineShare } from './fitness-data.js';
import { t, locale, movementName, movementCue, translateStatic, languagePreference, tagsLabel, missingMovementTranslations, resolveLanguage } from './i18n.js';
import { exercises, swapGroups } from './exercises.js';
import { exercisePoses } from './exercise-poses.js';
import { drawPose } from './poses.js';
import { measurementPoints, timedActivityByDay, valueScale } from './progress-charts.js';
import { areas, stretches, stretchesFor } from './library.js';
import { createTimer } from './timer.js';

for (const [index, expected] of [305, 605, 905].entries()) {
  const { minutes, holds, steps } = routines[index];

  test(minutes + ' minute preset totals and transitions', () => {
    assert.equal(steps.reduce((sum, step) => sum + step.seconds, 0), expected);
    assert.equal(steps.length, holds.length * 2);
    assert.ok(holds.filter(hold => hold.seconds === 30).length > holds.length / 2);
    const floor = holds.findIndex(hold => hold.position === 'lying');
    assert.ok(floor > 0);
    assert.ok(holds.slice(floor).every(hold => hold.position === 'lying'));
    assert.equal(steps.filter(step => step.name === 'Move to the floor').length, 1);
    steps.forEach((step, index) => {
      if (index === 0) {
        assert.equal(step.name, 'Get ready');
        assert.equal(step.kind, 'change');
        assert.equal(step.seconds, 5);
        assert.equal(step.pose, steps[1].pose);
        return;
      }
      if (index % 2 === 1) {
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
  time = 2000;
  timer.pause();
  time += 90000;
  assert.deepEqual(timer.read(), { index: 0, seconds: 3, running: false });
  timer.resume();
  time += 3000;
  assert.deepEqual(timer.read(), { index: 1, seconds: 30, running: true });
});

test('skip gives the following phase its full time and preserves pause', () => {
  let time = 0;
  const timer = createTimer(routines[0].steps, () => time);
  timer.resume();
  time += 1600;
  timer.skip();
  assert.deepEqual(timer.read(), { index: 1, seconds: 30, running: true });
  timer.pause();
  timer.skip();
  time += 50000;
  assert.deepEqual(timer.read(), { index: 2, seconds: 5, running: false });
});

test('pause just after preparation preserves the elapsed part of the hold', () => {
  let time = 0;
  const timer = createTimer(routines[0].steps, () => time);
  timer.resume();
  time = 6500;
  timer.pause();
  assert.deepEqual(timer.read(), { index: 1, seconds: 29, running: false });
  time += 60000;
  timer.resume();
  time += 28500;
  assert.deepEqual(timer.read(), { index: 2, seconds: 5, running: true });
});

test('release assets load with correct byte checksums at a GitHub Pages-style subdirectory', async context => {
  const worker = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
  const hashes = JSON.parse(worker.match(/const releaseHashes = (\{[\s\S]*?\});/)[1]);
  const files = new Map(await Promise.all(Object.keys(hashes).map(async path =>
    [path.slice(2), await readFile(new URL(path, import.meta.url))])));
  const server = createServer((request, response) => {
    const path = request.url.startsWith('/stretch-app/') ? request.url.slice('/stretch-app/'.length) || 'index.html' : null;
    if (!files.has(path)) { response.writeHead(404).end(); return; }
    if (path.endsWith('.js')) response.setHeader('Content-Type', 'text/javascript');
    response.end(files.get(path));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  context.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/stretch-app/';
  await Promise.all(Object.entries(hashes).map(async ([path, hash]) => {
    const response = await fetch(new URL(path, url));
    assert.equal(response.status, 200, path);
    if (path.endsWith('.js')) assert.equal(response.headers.get('content-type'), 'text/javascript');
    const digest = await webcrypto.subtle.digest('SHA-256', await response.arrayBuffer());
    assert.equal(Buffer.from(digest).toString('hex'), hash, path);
  }));
  assert.equal((await fetch(new URL('Fitness-data.js', url))).status, 404);
});

test('worker caches the local app shell and serves a GitHub Pages project path offline', async () => {
  const scope = 'https://example.github.io/stretch-app/';
  const files = new Map();
  const listeners = {};
  let staleDataModule = true;
  const cache = {
    async addAll(requests) {
      for (const { url } of requests) {
        assert.ok(url.startsWith(scope));
        const path = url.slice(scope.length);
        const content = staleDataModule && path === 'fitness-data.js'
          ? Buffer.from('export const movements = [];')
          : await readFile(new URL('./' + path, import.meta.url));
        files.set(url, content);
      }
    },
    async match(url) { return files.has(url) ? new Response(files.get(url)) : undefined; },
  };
  const deleted = [];
  let clients = [{ id: 'one', url: scope }, { id: 'two', url: scope }];
  let skippedWaiting = false;
  const messages = [];
  runInNewContext(await readFile(new URL('./sw.js', import.meta.url), 'utf8'), {
    self: {
      registration: { scope },
      clients: { matchAll: async () => clients },
      skipWaiting: async () => { skippedWaiting = true; },
      addEventListener(name, callback) { listeners[name] = callback; },
    },
    caches: {
      async open() { return cache; },
      async keys() { return ['stretch-app:' + scope + ':v15.2:previous', 'unrelated-cache']; },
      async delete(key) { deleted.push(key); },
    },
    URL, Request, crypto: webcrypto,
    fetch() { assert.fail('Unexpected network request while offline'); },
  });
  let task;
  listeners.install({ waitUntil(promise) { task = promise; } });
  await assert.rejects(task, /Release file does not match:.*fitness-data\.js/);
  assert.equal(deleted.length, 1);
  assert.ok(deleted[0].startsWith('stretch-app:' + scope + ':v17.3:'));
  deleted.length = 0;
  staleDataModule = false;
  listeners.install({ waitUntil(promise) { task = promise; } });
  await task;
  listeners.activate({ waitUntil(promise) { task = promise; } });
  await task;
  assert.deepEqual(deleted, ['stretch-app:' + scope + ':v15.2:previous']);
  const apply = () => listeners.message({ data: { type: 'APPLY_UPDATE' },
    source: { id: 'one', postMessage: value => messages.push(value.type) },
    waitUntil(promise) { task = promise; } });
  apply();
  await task;
  assert.equal(skippedWaiting, false);
  assert.deepEqual(messages, ['UPDATE_BLOCKED']);
  clients = [{ id: 'one', url: scope }, { id: 'unrelated', url: 'https://example.github.io/other/' }];
  apply();
  await task;
  assert.equal(skippedWaiting, true);
  async function offline(url, mode) {
    let response;
    listeners.fetch({
      request: { url, mode, method: 'GET' },
      respondWith(promise) { response = promise; },
    });
    return Buffer.from(await (await response).arrayBuffer());
  }
  assert.match(String(await offline(scope + '?from=home', 'navigate')), /<title>Move<\/title>/);
  for (const file of ['app.js', 'i18n.js', 'routines.js', 'timer.js', 'poses.js', 'library.js', 'fitness.js', 'fitness-data.js', 'exercises.js', 'exercise-poses.js', 'progress-charts.js', 'style.css']) {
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
      { id: 'football-1', date, movement: 'football', seconds: 900 },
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

test('weight editing and backup import keep one active weigh-in per day and preserve conflicts', () => {
  const day = '2026-12-10';
  const later = '2026-12-11';
  const weight = (id, day, time, kg) => ({ id, day, time, kg, movement: 'bodyweight', date: new Date(day + 'T' + time).toISOString() });
  const early = weight('early', day, '08:00', 76.2);
  const late = weight('late', day, '19:30', 76.5);
  const next = weight('next', later, '11:00', 76.4);
  const legacy = { ...early };
  delete legacy.day;
  delete legacy.time;
  const data = readBackup({ version: 1, entries: [legacy, late, next], routines: [] });
  assert.equal(data.entries.length, 3);
  assert.equal(activeWeight(data.entries, day).id, 'late');
  assert.equal(data.entries.find(entry => entry.id === 'early').inactive, true);
  const update = weight('new', day, '22:30', 76.35);
  assert.equal(saveWeight(data, update).conflict.id, 'late');
  const updated = saveWeight(data, update, { replaceId: 'late' }).data;
  assert.equal(updated.entries.length, 3);
  assert.equal(activeWeight(updated.entries, day).kg, 76.35);
  const moved = weight('late', later, '07:45', 76.35);
  assert.equal(saveWeight(updated, moved, { editId: 'late' }).conflict.id, 'next');
  const resolved = saveWeight(updated, moved, { editId: 'late', replaceId: 'next' }).data;
  assert.equal(activeWeight(resolved.entries, later).id, 'late');
  assert.equal(resolved.entries.find(entry => entry.id === 'next').inactive, true);
  assert.equal(activeWeight(resolved.entries, day), undefined);
  const incoming = readBackup({ version: 1, entries: [weight('imported', later, '23:30', 76.9)], routines: [] });
  const merged = readBackup(mergeBackup(resolved, incoming));
  assert.equal(activeWeight(merged.entries, later).id, 'late');
  assert.equal(merged.entries.find(entry => entry.id === 'imported').inactive, true);
  assert.equal(merged.entries.length, 4);
});

test('fitness controls handle activity, steps, preset undo, a mixed routine, and session swaps', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const nodes = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, makeNode()]));
  const storage = new Map();
  let latestScreen;
  let id = 0;
  let time = 0;
  let tick;
  let confirmDelete = false;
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
      focus() {},
      checkValidity() { return true; },
      reportValidity() { return true; },
    };
  }
  const get = name => {
    assert.ok(nodes.has(name), 'Missing HTML element ' + name);
    return nodes.get(name);
  };
  const model = await readFile(new URL('./fitness.js', import.meta.url), 'utf8');
  const plotted = [];
  let visiblePresets;
  const { initFitness } = runInNewContext(model.replace(/^import .*;$/gm, '').replace('export function', 'function')
    + '\n({ initFitness });', {
    illustration, illustrationPaths, paintIllustration, rotateSuggestion,
    t, locale, movementName, movementCue, tagsLabel, movements, readBackup, mergeBackup, activityTypes, activityLabels, presetTypes, localDay, localTime, activeWeight, saveWeight, addActivity, makeRoutineShare, importRoutineShare,
    createTimer: steps => createTimer(steps, () => time), exercisePoses, drawPose() {}, holdSteps, sideCue, swapGroups, routines, buildRoutine,
    calendarPeriod, measurementPoints, timedActivityByDay, drawProgressChart(canvas, points, options) { plotted.push({ points, options }); },
    document: { getElementById: get, createElement: makeNode, querySelectorAll: () => [], addEventListener() {} },
    Date: TestDate, window: { addEventListener() {}, confirm: () => confirmDelete },
    setInterval(callback) { tick = callback; }, crypto: { randomUUID: () => String(++id) },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    Option: function (label, value) { Object.assign(this, { label, value }); },
  });
  const fitness = initFitness({
    show: screen => { latestScreen = screen; }, unlockAudio() {}, playChime() {},
    renderPresets: presets => { visiblePresets = presets; },
  });
  assert.equal(fitness.needsSetup(), true);
  fitness.finishSetup();
  assert.equal(fitness.needsSetup(), false);
  get('profile-name').value = 'Sample profile';
  get('profile-form').onsubmit({ preventDefault() {} });
  assert.equal(readBackup(JSON.parse(storage.get('stretch-fitness-v1'))).profile.name, 'Sample profile');
  get('browse-fitness').events.click();
  assert.equal(latestScreen, 'fitness');
  assert.ok(get('exercise-list').children.some(row => /Push-up/.test(row.children.map(child => child.textContent ?? '').join(' ').trim())));
  get('custom-name').value = 'Morning';
  for (const movement of ['pushup', 'stretch-side']) {
    get('custom-movement').value = movement;
    get('custom-add').onclick();
  }
  const event = { preventDefault() {}, target: { reset() {} } };
  get('routine-form').onsubmit(event);
  get('custom-list').children[0].events.click();
  assert.equal(get('fitness-routine').hidden, false);
  assert.equal(get('saved-routine-duration-note').hidden, false);
  get('saved-routine-start').onclick();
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
  assert.equal(get('exercise-side-phase').textContent, 'Get ready');
  assert.equal(get('exercise-clock').textContent, '0:05');
  time += 5000;
  tick();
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
  assert.equal(get('fitness-complete').hidden, false);
  assert.equal(get('fitness-title').textContent, 'Round finished');
  assert.equal(fitness.canReload(), false);
  get('routine-finish').onclick();
  assert.equal(get('fitness-title').textContent, 'Routine complete');
  assert.equal(get('routine-summary-name').textContent, 'Morning');
  assert.equal(get('routine-summary-time').textContent, '1:10');
  assert.equal(get('routine-summary-count').textContent, '2 movements logged');
  assert.equal(get('routine-summary-items').children[0].children[0].textContent, 'Knee push-up');
  assert.equal(get('routine-summary-items').children[0].children[1].textContent, 'Round 1 · 2 sets × 10 reps');
  assert.equal(get('routine-summary-items').children[1].children[1].textContent, 'Round 1 · 1:00 · Both sides');
  get('routine-summary-done').onclick();
  assert.equal(latestScreen, 'home');
  get('strength-routines').children[0].events.click();
  get('saved-routine-start').onclick();
  get('exercise-skip').onclick();
  get('exercise-skip').onclick();
  get('routine-finish').onclick();
  assert.equal(get('fitness-title').textContent, 'Routine finished');
  assert.equal(get('routine-summary-count').textContent, '0 movements logged · 2 skipped');
  assert.equal(get('routine-summary-items').children.length, 0);
  get('routine-summary-done').onclick();
  get('strength-routines').children[0].events.click();
  get('saved-routine-start').onclick();
  get('exercise-close').onclick();
  assert.equal(get('fitness-complete').hidden, true);
  assert.equal(get('fitness-routine').hidden, false);
  get('quick-activity').onclick();
  get('activity-label').value = 'Cycling';
  get('activity-distance').value = '12.4';
  get('activity-minutes').value = '15';
  get('activity-form').onsubmit(event);
  get('activity-form').onsubmit(event);
  get('quick-weight').onclick();
  assert.equal(get('fitness-weight').hidden, false);
  get('history-weight').onclick();
  assert.equal(get('weight-date').value, localDay());
  get('bodyweight-value').value = '76.2';
  get('bodyweight-form').onsubmit(event);
  const saved = readBackup(JSON.parse(storage.get('stretch-fitness-v1')));
  assert.deepEqual(saved.entries.map(entry => entry.movement), ['kneePushup', 'stretch-side', 'other', 'bodyweight']);
  assert.deepEqual(saved.routines[0].items, ['pushup', 'stretch-side']);
  assert.equal(saved.entries[1].side, 'Both');
  assert.equal(saved.entries[1].seconds, 60);
  assert.equal(saved.entries[2].seconds, 900);
  assert.equal(saved.entries[2].distance, 12.4);
  assert.equal(saved.entries[3].kg, 76.2);
  assert.equal(get('history-weight').textContent, "Edit today's weight");
  assert.equal(get('today-goal-meter').max, 30);
  get('weight-other-date').onclick();
  get('bodyweight-value').value = '76.3';
  get('bodyweight-form').onsubmit(event);
  assert.equal(get('weight-resolve').textContent, 'Update existing entry');
  get('weight-resolve').onclick();
  assert.equal(get('today-weight').textContent, '76.3 kg');
  assert.equal(get('weight-history').children.length, 1);
  get('goal-minutes').value = '45';
  get('goal-form').onsubmit(event);
  assert.equal(get('today-goal-meter').max, 45);
  get('disable-goal').onclick();
  assert.equal(get('today-goal-meter').hidden, true);
  get('progress-filter').value = 'bodyweight';
  get('progress-filter').onchange();
  assert.ok(plotted.some(chart => chart.options.trend && chart.points[0].value === 76.3));
  get('progress-filter').value = '';
  get('progress-filter').onchange();
  assert.ok(plotted.some(chart => chart.options.daily && Math.abs(chart.points[0].value - (16 + 10 / 60)) < 0.001));
  get('exercise-list').children.find(row => /^Knee push-up/.test(row.children.map(child => child.textContent ?? '').join(' ').trim())).events.click();
  assert.match(get('exercise-last').textContent, /2 sets × 10 reps/);
  get('exercise-close').onclick();
  get('quick-activity').onclick();
  assert.equal(get('activity-date').value, localDay());
  get('activity-date').value = '2026-01-19';
  assert.ok(get('activity-suggestions').children.some(item => item.value === 'Cycling'));
  get('activity-label').value = 'Paddleboarding';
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
  const other = updated().entries.find(entry => entry.activityLabel === 'Paddleboarding');
  assert.equal(other.day, '2026-01-19');
  assert.equal(other.note, 'With friends');
  assert.equal(other.activityLabel, 'Paddleboarding');
  assert.equal(other.seconds, undefined);
  get('undo-preset').onclick();
  assert.equal(updated().entries.some(entry => entry.movement === 'preset-5'), false);
  for (const side of ['Left', 'Right']) {
    get('exercise-list').children.find(row => /^Knee side plank/.test(row.children.map(child => child.textContent ?? '').join(' ').trim())).events.click();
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
  time += 15321;
  tick();
  assert.equal(get('ride-time').textContent, '0:15.321');
  get('ride-save').onclick();
  get('activity-label').value = 'Cycling';
  get('activity-form').onsubmit(event);
  get('activity-form').onsubmit(event);
  assert.deepEqual(updated().entries.filter(entry => entry.activityLabel === 'Cycling').map(entry => entry.seconds), [900, 15]);
  get('ride-toggle').onclick();
  time += 2345;
  get('ride-reset').onclick();
  assert.equal(get('ride-time').textContent, '0:00.000');
  get('nav-history').onclick();
  assert.equal(get('fitness-history').hidden, false);
  const remove = get('weight-history').children[0].children[3].children[1];
  remove.events.click();
  assert.equal(get('weight-history').children.length, 1);
  confirmDelete = true;
  remove.events.click();
  assert.equal(get('weight-history').children.length, 0);
  get('nav-progress').onclick();
  assert.equal(get('fitness-progress').hidden, false);
  get('progress-filter').value = 'cycling';
  get('progress-filter').onchange();
  get('progress-metric').value = 'Distance per ride';
  get('progress-metric').onchange();
  assert.ok(get('history-progress').children.some(chart => chart.children[0]?.textContent === 'Distance per ride (km)'));
  get('quick-cardio').onclick();
  assert.equal(get('fitness-cardio').hidden, false);
  get('quick-activity').onclick();
  get('activity-label').value = 'Walk';
  get('activity-distance').value = '3.2';
  get('activity-minutes').value = '35';
  get('activity-form').onsubmit(event);
  assert.equal(updated().entries.find(entry => entry.activityLabel === 'Walk').distance, 3.2);
  assert.ok(get('cardio-log').children.some(row => row.children[1]?.textContent.includes('12.4 km')));
  const cyclingRow = get('cardio-log').children.find(row => row.children[1]?.textContent.includes('12.4 km'));
  cyclingRow.children.at(-1).children[0].events.click();
  get('activity-label').value = 'Cycling';
  get('activity-minutes').value = '20';
  get('activity-time').value = '08:30';
  get('activity-form').onsubmit(event);
  assert.equal(updated().entries.find(entry => entry.distance === 12.4).seconds, 1200);
  assert.equal(updated().entries.find(entry => entry.distance === 12.4).time, '08:30');
  assert.equal(updated().entries.filter(entry => entry.distance === 12.4).length, 1);
  const walkingRow = get('cardio-log').children.find(row => row.children[0]?.textContent === 'Walk');
  walkingRow.children.at(-1).children[1].events.click();
  assert.equal(updated().entries.some(entry => entry.activityLabel === 'Walk'), false);
  get('quick-activity').onclick();
  assert.equal(get('activity-suggestions').children.filter(item => item.value === 'Cycling').length, 1);
  get('close-activity').onclick();
  get('strength-library').onclick();
  get('create-exercise').onclick();
  get('custom-exercise-name').value = 'Sample band move';
  get('custom-exercise-area').value = 'Arms, shoulders';
  get('custom-exercise-equipment').value = 'Resistance band';
  get('custom-exercise-mode').value = 'reps';
  get('custom-exercise-cue').value = 'Sample instruction';
  get('custom-exercise-form').onsubmit(event);
  const custom = updated().customExercises[0];
  assert.ok(custom.id.startsWith('custom-'));
  get('exercise-list').children.find(row => row.children.map(child => child.textContent ?? '').join(' ').trim().includes('Sample band move')).events.click();
  assert.equal(get('exercise-diagrams').hidden, true);
  get('exercise-note').value = 'Sample setup';
  get('exercise-note-save').onclick();
  assert.equal(updated().setupNotes[custom.id], 'Sample setup');
  get('exercise-sets').value = '2';
  get('exercise-reps').value = '10';
  get('exercise-form').onsubmit(event);
  assert.ok(updated().entries.some(entry => entry.movement === custom.id));
  get('exercise-list').children.find(row => row.children.map(child => child.textContent ?? '').join(' ').trim().includes('Sample band move')).events.click();
  assert.equal(get('exercise-note').value, 'Sample setup');
  get('exercise-note-remove').onclick();
  assert.equal(updated().setupNotes[custom.id], undefined);
  get('edit-exercise').onclick();
  get('custom-exercise-name').value = 'Renamed band move';
  get('custom-exercise-form').onsubmit(event);
  assert.equal(updated().customExercises[0].id, custom.id);
  get('exercise-list').children.find(row => row.children.map(child => child.textContent ?? '').join(' ').trim().includes('Renamed band move')).events.click();
  get('archive-exercise').onclick();
  assert.equal(updated().customExercises[0].archived, true);
  assert.ok(updated().entries.some(entry => entry.movement === custom.id));
  assert.ok(!get('exercise-list').children.some(row => row.children.map(child => child.textContent ?? '').join(' ').trim().includes('Renamed band move')));
  get('stretch-custom').onclick();
  assert.equal(get('fitness-custom').hidden, false);
  get('custom-name').value = 'Evening stretch';
  get('custom-movement').value = 'stretch-side';
  get('custom-add').onclick();
  get('routine-form').onsubmit(event);
  assert.ok(get('stretch-routines').children.some(row => row.children[0].textContent === 'Evening stretch'));
  assert.ok(!get('strength-routines').children.some(row => row.children[0].textContent === 'Evening stretch'));
  const stretchRow = get('stretch-routines').children[0];
  assert.equal(stretchRow.className, 'preset');
  assert.match(stretchRow.children[1].textContent, /≈ 1:10 · 1 exercise · Stretch/);
  fitness.editPreset(routines[0]);
  get('custom-name').value = 'Morning mobility';
  get('custom-movement').value = 'stretch-anklePumps';
  get('custom-add').onclick();
  get('routine-form').onsubmit(event);
  const preset = visiblePresets[0];
  assert.equal(preset.name, 'Morning mobility');
  assert.equal(preset.steps.reduce((sum, step) => sum + step.seconds, 0), 340);
  assert.equal(updated().presets['5'].sequence.at(-1)[0], 'anklePumps');
  assert.equal(routines[0].name, 'Wake Up');
  assert.ok(html.indexOf('id="main-nav"') < html.indexOf('<main>'));
  assert.ok(!html.includes('id="bottom-nav"'));
  assert.match(html.split('id="options-card"')[1], /id="backup-download"[\s\S]*id="backup-upload"/);
  get('ride-name').value = 'Sample walk';
  get('ride-toggle').onclick();
  time += 60000;
  initFitness({ show() {}, unlockAudio() {}, playChime() {} });
  assert.equal(get('ride-name').value, 'Sample walk');
  assert.equal(get('ride-time').textContent, '1:00.000');
  get('ride-reset').onclick();
  const priorData = updated();
  const { profile, ...legacyUser } = priorData;
  storage.set('stretch-fitness-v1', JSON.stringify(legacyUser));
  const migrated = initFitness({ show() {}, unlockAudio() {}, playChime() {} });
  assert.equal(migrated.needsSetup(), true);
  migrated.finishSetup();
  assert.deepEqual(updated().entries, priorData.entries);
  assert.deepEqual(updated().routines, priorData.routines);
  assert.deepEqual(updated().steps, priorData.steps);
  get('browse-fitness').events.click();
  get('strength-routines').children[0].events.click();
  get('saved-routine-start').onclick();
  get('exercise-sets').value = '1';
  get('exercise-reps').value = '20';
  time += 45000;
  get('exercise-form').onsubmit(event);
  get('exercise-skip').onclick();
  assert.equal(get('routine-summary-time').textContent, '0:45');
  assert.equal(get('routine-summary-count').textContent, '1 movement logged · 1 skipped');
  assert.equal(get('routine-summary-items').children[0].children[1].textContent, 'Round 1 · 1 set × 20 reps');
  get('routine-finish').onclick();
  get('exercise-form').onsubmit(event);
  assert.equal(updated().entries.length, priorData.entries.length + 1);
  get('browse-fitness').events.click();
  get('freestyle-start').onclick();
  get('freestyle-add').onclick();
  get('exercise-list').children.find(row => /^Push-up /.test(row.children.map(child => child.textContent ?? '').join(' ').trim())).events.click();
  get('exercise-sets').value = '2';
  get('exercise-reps').value = '12';
  get('exercise-form').onsubmit(event);
  assert.equal(get('freestyle-items').children.length, 1);
  assert.equal(updated().workouts.length, (priorData.workouts?.length ?? 0) + 1);
  const resumed = initFitness({ show() {}, unlockAudio() {}, playChime() {} });
  assert.equal(resumed.canReload(), false);
  get('freestyle-start').onclick();
  assert.equal(get('freestyle-items').children.length, 1);
  get('freestyle-items').children[0].children.at(-2).events.click();
  assert.equal(Number(get('exercise-reps').value), 12);
  get('exercise-reps').value = '14';
  get('exercise-form').onsubmit(event);
  get('freestyle-add').onclick();
  get('exercise-list').children.find(row => /^Squat /.test(row.children.map(child => child.textContent ?? '').join(' ').trim())).events.click();
  get('exercise-sets').value = '1';
  get('exercise-reps').value = '15';
  get('exercise-form').onsubmit(event);
  assert.equal(get('freestyle-items').children.length, 2);
  get('freestyle-save-routine').onclick();
  const completedWorkout = updated().workouts.at(-1);
  assert.equal(completedWorkout.items.length, 2);
  assert.equal(updated().entries.find(entry => entry.id === completedWorkout.items[0]).reps, 14);
  assert.equal(get('fitness-custom').hidden, false);
  get('custom-name').value = 'From workout';
  get('routine-form').onsubmit(event);
  const fromWorkout = updated().routines.find(routine => routine.name === 'From workout');
  assert.deepEqual(fromWorkout.plan, [{ sets: 2, reps: 14 }, { sets: 1, reps: 15 }]);
  assert.deepEqual(mergeBackup(updated(), updated()).workouts, updated().workouts);
  get('nav-history').onclick();
  get('workout-history').children[0].children.at(-1).events.click();
  assert.equal(get('custom-draft').children.length, 2);
  get('custom-draft').children[1].children.at(-1).children[0].events.click();
  get('custom-name').value = 'Reordered copy';
  get('routine-form').onsubmit(event);
  assert.deepEqual(updated().routines.find(routine => routine.name === 'Reordered copy').items, ['squat', 'pushup']);
  assert.deepEqual(updated().workouts.at(-1), completedWorkout);
  get('strength-routines').children.find(row => row.children[0].textContent === 'Reordered copy').events.click();
  get('delete-routine').onclick();
  assert.ok(!updated().routines.some(routine => routine.name === 'Reordered copy'));
  assert.deepEqual(updated().workouts.at(-1), completedWorkout);
  const minutesBeforeWorkout = Number.parseFloat(get('today-minutes').textContent);
  get('freestyle-start').onclick();
  get('freestyle-add').onclick();
  get('exercise-list').children.find(row => /^Forearm plank /.test(row.children.map(child => child.textContent ?? '').join(' ').trim())).events.click();
  get('exercise-seconds').value = '20';
  get('exercise-timer-toggle').onclick();
  assert.equal(get('exercise-side-phase').textContent, 'Get ready');
  get('exercise-skip').onclick();
  assert.equal(get('exercise-clock').textContent, '0:20');
  time += 90000;
  tick();
  get('exercise-form').onsubmit(event);
  const pending = JSON.parse(storage.get('move-freestyle-v1'));
  assert.equal(readBackup({ ...updated(), freestyleDraft: pending }).freestyleDraft.entries[0].seconds, 20);
  get('freestyle-save').onclick();
  assert.equal(updated().workouts.at(-1).seconds, 90);
  assert.equal(updated().entries.at(-1).seconds, 20);
  assert.equal(Number.parseFloat(get('today-minutes').textContent), minutesBeforeWorkout + 1.5);
  get('routine-category').value = 'aerobics';
  get('routine-category').onchange();
  assert.equal(get('unified-routines').children.length, 8);
  get('routine-search').value = 'low-impact';
  get('routine-search').oninput();
  assert.equal(get('unified-routines').children.length, 1);
  get('unified-routines').children[0].children[0].events.click();
  get('saved-routine-start').onclick();
  assert.equal(get('exercise-title').textContent, 'March in place');
  assert.equal(get('exercise-side-phase').textContent, 'Get ready');
  get('exercise-close').onclick();
  get('home-create').onclick();
  for (const id of ['stepJack', 'pushup', 'stretch-calf']) {
    get('custom-movement').value = id;
    get('custom-add').onclick();
  }
  get('custom-name').value = 'Mixed starter';
  get('routine-form').onsubmit(event);
  assert.deepEqual(updated().routines.find(routine => routine.name === 'Mixed starter').items, ['stepJack', 'pushup', 'stretch-calf']);
  resumed.openLibrary();
  get('exercise-clear').onclick();
  get('exercise-search').value = 'wall push-up';
  get('exercise-search').oninput();
  assert.equal(get('exercise-list').children.length, 1);
  get('exercise-list').children[0].events.click();
  assert.equal(get('exercise-easier').hidden, true);
  assert.equal(get('exercise-harder').hidden, false);
  get('exercise-favourite').onclick();
  assert.deepEqual(updated().favourites, ['wallPushup']);
  assert.deepEqual(mergeBackup(priorData, updated()).favourites, ['wallPushup']);
  get('exercise-harder').onclick();
  assert.equal(get('exercise-title').textContent, 'Hands-elevated push-up');
  get('exercise-close').onclick();
  get('exercise-search').value = '';
  get('exercise-favourites').checked = true;
  get('exercise-favourites').onchange();
  assert.equal(get('exercise-list').children.length, 1);

  get('routine-category').value = '';
  get('routine-search').value = '';
  get('home-create').onclick();
  get('custom-name').value = 'Variable-set circuit';
  get('custom-intensity').value = 'Moderate';
  for (const id of ['goblet', 'stretch-frontPlank']) {
    get('custom-movement').value = id;
    get('custom-add').onclick();
  }
  get('routine-form').onsubmit(event);
  const template = updated().routines.find(item => item.name === 'Variable-set circuit');
  assert.equal(template.intensity, 'Moderate');
  get('my-routines').children.find(row => row.children[0].children[0].textContent === template.name).children[0].events.click();
  get('saved-routine-start').onclick();
  get('exercise-reps').value = '20';
  get('exercise-weight').value = '8';
  get('exercise-complete-set').onclick();
  get('exercise-rest-30').onclick();
  get('exercise-rest-30').onclick();
  assert.equal(get('exercise-rest-clock').textContent, '1:00');
  time += 60000;
  tick();
  assert.equal(get('exercise-rest-status').textContent, 'Rest complete');
  get('exercise-copy-set').onclick();
  assert.equal(Number(get('exercise-reps').value), 20);
  get('exercise-reps').value = '15';
  get('exercise-weight').value = '10';
  get('exercise-complete-set').onclick();
  const firstSetReps = get('exercise-completed-sets').children[0].children[1];
  firstSetReps.value = '18';
  firstSetReps.events.input();
  get('exercise-reps').value = '7';
  get('exercise-complete-set').onclick();
  get('exercise-completed-sets').children[2].children.at(-1).events.click();
  get('exercise-form').onsubmit(event);
  assert.equal(get('exercise-timer-toggle').textContent, 'Start timer');
  get('exercise-timer-toggle').onclick();
  assert.equal(get('exercise-clock').textContent, '0:05');
  time += 10000;
  tick();
  get('exercise-timer-toggle').onclick();
  assert.equal(get('exercise-timer-toggle').textContent, 'Resume');
  get('exercise-timer-finish').onclick();
  get('exercise-complete-set').onclick();
  get('exercise-form').onsubmit(event);
  const before = updated().workouts.length;
  get('round-rest-60').onclick();
  get('round-rest-cancel').onclick();
  get('routine-repeat').onclick();
  assert.match(get('exercise-position').textContent, /Round 2/);
  get('exercise-reps').value = '10';
  get('exercise-weight').value = '12';
  get('exercise-complete-set').onclick();
  get('exercise-form').onsubmit(event);
  get('exercise-skip').onclick();
  assert.equal(updated().workouts.length, before);
  get('routine-finish').onclick();
  get('routine-finish').onclick();
  assert.equal(updated().workouts.length, before + 1);
  const circuit = updated().workouts.at(-1);
  const circuitResults = circuit.items.map(id => updated().entries.find(entry => entry.id === id));
  assert.deepEqual(circuitResults.map(entry => entry.round), [1, 1, 2]);
  assert.deepEqual(circuitResults.map(entry => entry.setResults), [
    [{ reps: 18, kg: 8 }, { reps: 15, kg: 10 }], [{ seconds: 5 }], [{ reps: 10, kg: 12 }],
  ]);
  assert.deepEqual(updated().routines.find(item => item.id === template.id), template);
  assert.deepEqual(mergeBackup(updated(), updated()).workouts.at(-1), circuit);
  const presetRounds = [[{ movement: 'stretch-upwardSalute', seconds: 15 }], [{ movement: 'stretch-side', seconds: 20, side: 'Left' }]];
  assert.equal(resumed.logPreset('multi-round-preset', 5, 35, undefined, presetRounds), true);
  assert.deepEqual(updated().entries.find(entry => entry.id === 'multi-round-preset').presetRounds, presetRounds);
  get('undo-preset').onclick();
  assert.ok(!updated().entries.some(entry => entry.id === 'multi-round-preset'));

  // QA-001, QA-002, QA-005 and QA-019. Recreate the controller after the first set.
  get('home-create').onclick();
  get('custom-name').value = 'Recovery sample';
  get('custom-movement').value = 'row';
  get('custom-add').onclick();
  get('routine-form').onsubmit(event);
  const recoveryTemplate = updated().routines.find(item => item.name === 'Recovery sample');
  get('my-routines').children.find(row => row.children[0].children[0].textContent === recoveryTemplate.name).children[0].events.click();
  get('saved-routine-start').onclick();
  get('exercise-reps').value = '11';
  get('exercise-weight').value = '7.5';
  get('exercise-side').value = 'Left';
  get('exercise-complete-set').onclick();
  assert.deepEqual(JSON.parse(storage.get('move-workout-draft-v1')).sets, [{ reps: 11, side: 'Left', kg: 7.5 }]);
  assert.ok(!updated().entries.some(entry => entry.movement === 'row'));
  get('exercise-card').open = false;
  initFitness({ show() {}, unlockAudio() {}, playChime() {} });
  assert.equal(get('workout-recovery').hidden, false);
  get('recover-workout').onclick();
  assert.equal(get('exercise-completed-sets').children.length, 1);
  let prevent = false;
  get('exercise-form').events.keydown({ key: 'Enter', target: { matches: () => true }, preventDefault() { prevent = true; } });
  assert.equal(prevent, true);
  get('exercise-reps').value = '9';
  get('exercise-side').value = 'Right';
  get('exercise-reps').events.input();
  get('exercise-form').onsubmit(event);
  assert.equal(get('exercise-pending-actions').hidden, false);
  get('exercise-record-pending').onclick();
  get('routine-finish').onclick();
  get('routine-finish').onclick();
  const recoveredWorkout = updated().workouts.find(workout => workout.name === recoveryTemplate.name);
  assert.ok(recoveredWorkout);
  assert.equal(updated().workouts.filter(workout => workout.id === recoveredWorkout.id).length, 1);
  const recoveredEntry = updated().entries.find(entry => entry.id === recoveredWorkout.items[0]);
  assert.deepEqual(recoveredEntry.setResults.map(set => [set.side, set.reps]), [['Left', 11], ['Right', 9]]);
  assert.equal(storage.get('move-workout-draft-v1'), 'null');

  // QA-004. Edit the existing record and preserve its ID and routine.
  get('nav-history').onclick();
  const group = get('workout-history').children.find(row => row.children[0].textContent.startsWith(recoveryTemplate.name));
  group.children[1].children[0].children.at(-1).children[0].events.click();
  const reps = get('history-edit-sets').children[0].children[1].children[0];
  reps.value = '10';
  reps.events.input();
  get('history-edit-form').onsubmit(event);
  assert.equal(updated().entries.find(entry => entry.id === recoveredEntry.id).setResults[0].reps, 10);
  assert.deepEqual(updated().routines.find(item => item.id === recoveryTemplate.id), recoveryTemplate);

  // QA-007, QA-009 and QA-018. Clearing exercises preserves the original editing identity.
  get('my-routines').children.find(row => row.children[0].children[0].textContent === recoveryTemplate.name).children[0].events.click();
  get('saved-routine-edit').onclick();
  get('custom-clear').onclick();
  assert.equal(JSON.parse(storage.get('move-routine-editor-v1')).editId, recoveryTemplate.id);
  get('custom-movement').value = 'squat';
  get('custom-add').onclick();
  get('routine-form').onsubmit(event);
  assert.deepEqual(updated().routines.find(item => item.id === recoveryTemplate.id).items, ['squat']);
  assert.equal(updated().routines.filter(item => item.name === recoveryTemplate.name).length, 1);
  get('routine-duration').value = '5';
  get('routine-duration').onchange();
  assert.ok(visiblePresets.some(preset => preset.minutes === 5));

  // QA-008 and QA-017. Synonyms match the existing entry and zero matches are explicit.
  resumed.openLibrary();
  get('exercise-clear').onclick();
  get('exercise-search').value = 'press-up';
  get('exercise-search').oninput();
  assert.ok(get('exercise-list').children.some(row => row.children.some(child => child.textContent === 'Push-up')));
  get('exercise-search').value = 'no-movement-matches-this';
  get('exercise-search').oninput();
  assert.equal(get('exercise-empty').hidden, false);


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
    if (exercise.illustrated === false) { assert.equal(poses, undefined); assert.ok(exercise.cue); continue; }
    assert.equal(poses.length, exercise.mode === 'reps' || exercise.category === 'aerobics' ? 2 : 1, exercise.name);
    if (poses.length === 2) assert.notDeepEqual(poses[0][1].joints, poses[1][1].joints, exercise.name);
  }
});

test('all existing stretch and strength frames render with distinct limb colours in both themes', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'getComputedStyle');
  try {
    for (const [near, far] of [['#253b57', '#6e91b6'], ['#d9e7ff', '#a0b7dc']]) {
      globalThis.getComputedStyle = () => ({ getPropertyValue: name => ({ '--figure': near, '--figure-alt': far })[name] ?? '#555555' });
      function render(pose, side, floor, frame) {
        const colors = new Set();
        const ctx = new Proxy({ stroke() { colors.add(this.strokeStyle); } },
          { get: (target, key) => target[key] ?? (() => {}) });
        drawPose({ width: 424, height: 360, getContext: () => ctx }, pose, side, floor, frame);
        assert.ok(colors.has(near) && colors.has(far));
      }
      for (const stretch of stretches) {
        for (const side of stretch.side ? ['Left', 'Right'] : ['']) {
          render(stretch.pose, side, stretch.position !== 'standing');
        }
      }
      for (const [id, frames] of Object.entries(exercisePoses)) {
        assert.ok(exercises.some(exercise => exercise.id === id));
        for (const [caption, frame] of frames) {
          assert.ok(caption);
          for (const [joint, coordinates] of Object.entries(frame.joints)) {
            assert.equal(coordinates.length, Number(joint) < 3 ? 2 : 4, id);
            assert.ok(coordinates.every(Number.isFinite), id);
          }
          render(undefined, '', frame.floor, frame);
        }
      }
    }
  } finally {
    if (saved) Object.defineProperty(globalThis, 'getComputedStyle', saved);
    else delete globalThis.getComputedStyle;
  }
});

test('theme, color scheme and chime controls restore and save their preferences', async () => {
  const elements = new Map();
  function element() {
    const node = {
      style: {}, dataset: {}, attributes: {}, handlers: {}, children: [], classList: { toggle() {} },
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
    illustration, paintIllustration, t, locale, movementName, movementCue, translateStatic, languagePreference, routines, areas, stretchesFor, holdSteps, sideCue,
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
  byId('theme-light').handlers.click();
  byId('sound').handlers.click();
  assert.equal(root.dataset.theme, 'light');
  assert.equal(meta.content, '#F9F9F5');
  assert.equal(storage.get('stretch-theme'), 'light');
  assert.equal(byId('theme').attributes['aria-pressed'], 'false');
  assert.equal(byId('sound').textContent, 'Chime off');
  assert.equal(storage.get('stretch-chime'), 'off');
  for (const scheme of ['navy', 'plum', 'slate', 'red', 'yellow', 'green', 'orange', 'brown', 'lime']) {
    byId('scheme').handlers.change({ target: { value: scheme } });
    assert.equal(root.dataset.scheme, scheme);
    assert.equal(storage.get('stretch-scheme'), scheme);
    byId('theme').handlers.click();
    assert.equal(root.dataset.theme, 'dark');
    byId('theme-light').handlers.click();
    assert.equal(root.dataset.theme, 'light');
  }
  byId('scheme').handlers.change({ target: { value: 'plum' } });
  assert.equal(root.dataset.scheme, 'plum');
  assert.equal(root.dataset.theme, 'light');
  assert.equal(storage.get('stretch-scheme'), 'plum');
  byId('theme').handlers.click();
  assert.equal(root.dataset.scheme, 'plum');
  assert.equal(meta.content, '#1B1B1B');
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
  byId('presets').children[0].children[0].handlers.click();
  byId('start').handlers.click();
  byId('end').handlers.click();
  assert.deepEqual(completed, []);
  byId('start').handlers.click();
  assert.equal(byId('phase').textContent, 'Get ready');
  assert.equal(byId('step-title').textContent, 'Overhead reach');
  assert.equal(byId('countdown').textContent, '0:05');
  time += 305000;
  tick();
  tick();
  assert.deepEqual(completed, []);
  byId('preset-repeat').handlers.click();
  time += 305000;
  tick();
  byId('preset-finish').handlers.click();
  assert.deepEqual(completed.map(entry => entry.slice(0, 3)), [['2', 5, 520]]);
  assert.equal(completed[0][4].length, 2);
  assert.equal(byId('finished-time').textContent, '10:10');
  assert.equal(byId('finished-holds').children.length, routines[0].holds.length * 2);
  byId('presets').children[0].children[0].handlers.click();
  byId('start').handlers.click();
  byId('skip').handlers.click();
  byId('skip').handlers.click();
  time += 270000;
  tick();
  assert.equal(byId('finished-time').textContent, '4:30');
  assert.equal(byId('finished-holds').children.length, routines[0].holds.length - 1);
  byId('preset-finish').handlers.click();
  assert.deepEqual(completed.map(entry => entry.slice(0, 3)), [['2', 5, 520], ['3', 5, 230]]);
});


test('portable routine excludes personal data and gives independent IDs to imported definitions', () => {
  const definition = { id: 'custom-bands', name: 'Band movement', type: 'strength', area: 'Core', equipment: 'Resistance band',
    mode: 'reps', weighted: false, cue: 'Controlled movement' };
  const routine = { id: 'original', name: 'Workout', type: 'strength', items: ['pushup', definition.id], plan: [{ sets: 2 }, { sets: 3 }],
    personalNote: 'secret', kg: 22, reps: 15 };
  const file = makeRoutineShare(routine, [definition, { ...definition, id: 'custom-unused' }]);
  assert.deepEqual(Object.keys(file), ['format', 'version', 'routine', 'exercises']);
  assert.equal(file.exercises.length, 1);
  assert.equal(JSON.stringify(file).includes('secret'), false);
  assert.equal(JSON.stringify(file).includes('"kg"'), false);
  assert.equal(JSON.stringify(file).includes('"reps":15'), false);
  let id = 0;
  const copy = importRoutineShare(file, () => 'copy-' + ++id);
  assert.notEqual(copy.routine.id, routine.id);
  assert.equal(copy.routine.items[0], 'pushup');
  assert.notEqual(copy.exercises[0].id, definition.id);
  assert.equal(copy.routine.items[1], copy.exercises[0].id);
  assert.deepEqual(copy.routine.plan, routine.plan);
  assert.throws(() => importRoutineShare({ ...file, version: 99 }, () => 'id'), /routine file/);
  assert.throws(() => importRoutineShare({ ...file, exercises: [] }, () => 'id'), /invalid routine/);
});

test('extended backup keeps user-defined exercises, archived history, notes and preferences', () => {
  const definition = { id: 'custom-one', name: 'My move', type: 'strength', area: 'Core', equipment: 'Bodyweight',
    mode: 'seconds', weighted: false, cue: '', archived: true };
  const data = readBackup({ version: 1, entries: [{ id: 'old-log', date: '2026-01-01T10:00:00Z', movement: definition.id, seconds: 30 }],
    routines: [{ id: 'routine', name: 'My routine', items: [definition.id], plan: [{ seconds: 30 }] }],
    profile: { name: 'Test', setup: true }, preferences: { language: 'fr', theme: 'dark', scheme: 'slate' },
    customExercises: [definition], setupNotes: { [definition.id]: 'Setup' } });
  assert.equal(data.entries[0].movement, definition.id);
  assert.equal(data.customExercises[0].archived, true);
  assert.equal(data.setupNotes[definition.id], 'Setup');
  assert.equal(data.preferences.language, 'fr');
  const merged = mergeBackup(data, { ...data, profile: { name: 'Another', setup: true }, setupNotes: { [definition.id]: 'Other note' } });
  assert.equal(merged.profile.name, 'Test');
  assert.equal(merged.setupNotes[definition.id], 'Setup');
  assert.equal(merged.entries.length, 1);
  assert.throws(() => readBackup({ ...data, setupNotes: { unknown: 'note' } }), /Invalid exercise setup notes/);
});

test('French catalog covers every built-in movement and preserves custom content', async () => {
  const original = globalThis.localStorage;
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => 'fr' } });
    const french = await import('./i18n.js?test-french');
    assert.equal(french.locale, 'fr-FR');
    assert.equal(french.t('Home'), 'Accueil');
    assert.deepEqual(french.missingMovementTranslations(), []);
    assert.equal(french.movementName(exercises.find(item => item.id === 'pushup')), 'Pompes');
    assert.equal(french.movementName({ id: 'custom-example', name: 'Home' }), 'Home');
    assert.equal(french.movementCue({ id: 'custom-example' }, '', 'My cue'), 'My cue');
    assert.equal(french.resolveLanguage('device', 'fr-CA'), 'fr');
    assert.equal(french.resolveLanguage('device', 'en-GB'), 'en');
    assert.equal(french.resolveLanguage('en', 'fr-FR'), 'en');
    for (const file of ['app.js', 'fitness.js']) {
      const source = await readFile(new URL('./' + file, import.meta.url), 'utf8');
      const keys = [...source.matchAll(/\bt\((['"])([^'"\n]+)\1\)/g)].map(match => match[2]);
      for (const key of keys.filter(key => ![' minutes', '→'].includes(key))) {
        assert.notEqual(french.t(key), key, 'Missing French translation: ' + key);
      }
    }
    for (const key of ['Update now', 'Later', 'Start freestyle workout', 'Resume freestyle workout',
      'Save workout', 'Save workout and create routine', 'Create routine from workout', 'Planned repetitions']) {
      assert.notEqual(french.t(key), key, 'Missing French translation: ' + key);
    }
  } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original }); }
});

test('daily, weekly and monthly activity buckets count each timed record once', () => {
  const entries = [
    { day: '2026-01-01', seconds: 600 }, { day: '2026-01-02', seconds: 1200 },
    { day: '2026-01-05', seconds: 900 }, { day: '2026-02-01', seconds: undefined },
    { day: '2026-02-01', seconds: 300 },
  ];
  for (const period of ['day', 'week', 'month']) {
    assert.equal(timedActivityByDay(entries, period).reduce((sum, point) => sum + point.value, 0), 50);
  }
  assert.deepEqual(timedActivityByDay(entries, 'month').map(point => point.value), [45, 5]);
});

test('real ES module graph initializes Move and all main navigation routes', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const nodes = new Map();
  function node() {
    return {
      value: '', hidden: false, children: [], events: {}, dataset: {}, attributes: {},
      classList: { toggle() {} }, width: 440, height: 376, clientWidth: 0,
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, callback) { (this.events[name] ??= []).push(callback); },
      setAttribute(name, value) { this.attributes[name] = String(value); },
      focus() {}, reset() {}, checkValidity() { return true; }, reportValidity() { return true; },
      showModal() { this.open = true; },
      close() { this.open = false; for (const callback of this.events.close ?? []) callback(); },
      click() {
        for (const callback of this.events.click ?? []) callback({ target: this });
        this.onclick?.({ target: this });
      },
      getContext() { return new Proxy({}, { get: (target, key) => target[key] ?? (() => {}), set: (target, key, value) => (target[key] = value, true) }); },
    };
  }
  for (const match of html.matchAll(/<\w+\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    assert.ok(!nodes.has(match[1]), 'Duplicate ID: ' + match[1]);
    const element = node();
    element.hidden = /\bhidden\b/.test(match[0]);
    nodes.set(match[1], element);
  }
  const get = id => {
    assert.ok(nodes.has(id), 'Missing element: ' + id);
    return nodes.get(id);
  };
  get('library-type').value = 'All';
  get('exercise-type').value = 'strength';
  const brand = node();
  const stretchBack = node();
  const finishBack = node();
  const exerciseTab = node();
  exerciseTab.dataset.fitness = 'exercises';
  const customTab = node();
  customTab.dataset.fitness = 'custom';
  const root = node();
  const meta = node();
  const date = new Date().toISOString();
  const saved = { version: 1, entries: [{ id: 'existing', date, movement: 'pushup', sets: 1, reps: 20 }],
    routines: [{ id: 'saved', name: 'Morning', type: 'strength', items: ['pushup'] }],
    steps: {}, profile: { name: 'Sample', setup: true } };
  const storage = new Map([['stretch-fitness-v1', JSON.stringify(saved)]]);
  const original = new Map();
  let updateChecks = 0;
  const updateMessages = [];
  const registration = { waiting: null, addEventListener() {}, async update() { updateChecks += 1; } };
  let registered;
  const globals = {
    document: {
      documentElement: root, hidden: false, getElementById: get, createElement: node,
      querySelector: () => meta,
      querySelectorAll: selector => ({
        '[data-home]': [brand, get('nav-home')],
        '[data-stretch]': [stretchBack, finishBack],
        '[data-fitness]': [exerciseTab, customTab],
      })[selector] ?? [],
      addEventListener() {},
    },
    window: { addEventListener() {}, scrollTo() {}, confirm: () => false },
    navigator: { language: 'en', serviceWorker: {
      async register(path) { registered = path; return registration; },
      addEventListener() {}, controller: null,
    } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    Option: function (label, value) { Object.assign(this, { label, value }); },
    matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ getPropertyValue: () => '#123456' }),
    setInterval: () => 1,
  };
  for (const [key, value] of Object.entries(globals)) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  try {
    // This uses the genuine static imports and exports, with no rewritten imports.
    await import('./app.js');
    assert.equal(registered, './sw.js');
    assert.ok(updateChecks > 0, 'Startup checks for updates');
    assert.ok(get('home-title').textContent);
    const screen = (buttonId, screenId, panelId) => {
      get(buttonId).click();
      assert.equal(get(screenId).hidden, false, buttonId);
      if (panelId) assert.equal(get(panelId).hidden, false, buttonId);
    };
    screen('browse-library', 'fitness', 'fitness-exercises');
    assert.ok(get('exercise-list').children.length);
    get('exercise-list').children.find(row => row.children.some(child => child.textContent === 'Push-up')).click();
    assert.equal(get('exercise-card').open, true);
    get('exercise-close').click();
    customTab.click();
    assert.equal(get('fitness-custom').hidden, false);
    get('editor-back').click();
    assert.equal(get('stretch').hidden, false);
    screen('strength-library', 'fitness', 'fitness-exercises');
    exerciseTab.click();
    screen('nav-home', 'home');
    screen('quick-stretch', 'stretch');
    get('presets').children[0].children[0].click();
    assert.equal(get('preview').hidden, false);
    stretchBack.click();
    assert.equal(get('stretch').hidden, false);
    screen('stretch-library', 'fitness', 'fitness-exercises');
    screen('nav-home', 'home');
    screen('quick-stretch', 'stretch');
    screen('stretch-custom', 'fitness', 'fitness-custom');
    screen('editor-back', 'stretch');
    screen('nav-home', 'home');
    screen('browse-fitness', 'fitness', 'fitness-strength');
    get('strength-routines').children[0].click();
    assert.equal(get('fitness-routine').hidden, false);
    get('saved-routine-start').click();
    assert.equal(get('exercise-card').open, true);
    get('exercise-close').click();
    screen('saved-routine-back', 'stretch');
    screen('home-create', 'fitness', 'fitness-custom');
    screen('editor-back', 'stretch');
    screen('nav-home', 'home');
    screen('quick-movement', 'fitness', 'fitness-cardio');
    screen('quick-cardio', 'fitness', 'fitness-cardio');
    get('quick-activity').click();
    assert.equal(get('activity-card').open, true);
    get('close-activity').click();
    screen('nav-history', 'fitness', 'fitness-history');
    assert.ok(get('history-list').children.length);
    screen('history-open-weight', 'fitness', 'fitness-weight');
    get('history-weight').click();
    assert.equal(get('weight-card').open, true);
    get('close-weight').click();
    screen('weight-progress', 'fitness', 'fitness-progress');
    screen('nav-progress', 'fitness', 'fitness-progress');
    brand.click();
    assert.equal(get('home').hidden, false);
    screen('quick-weight', 'fitness', 'fitness-weight');
    screen('nav-home', 'home');
    get('open-steps').click();
    assert.equal(get('steps-card').open, true);
    get('close-steps').click();
    get('options').click();
    assert.equal(get('options-card').open, true);
    assert.equal(get('profile-name').value, 'Sample');
    get('options-card').close();
    screen('menu-about', 'about');
    assert.equal(get('options-card').open, false);
    get('about-back').click();
    assert.equal(get('home').hidden, false);
    registration.waiting = { postMessage: message => updateMessages.push(message.type) };
    await get('check-update').onclick();
    assert.equal(get('update-banner').hidden, false);
    get('update-later').click();
    assert.equal(get('update-banner').hidden, true);
    screen('quick-stretch', 'stretch');
    get('presets').children[0].children[0].click();
    get('start').click();
    get('update-now').click();
    assert.equal(updateMessages.length, 0);
    get('end').click();
    get('apply-update').click();
    assert.deepEqual(updateMessages, ['APPLY_UPDATE']);
    assert.deepEqual(JSON.parse(storage.get('stretch-fitness-v1')), saved);
  } finally {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test('startup recovery handles a broken module without altering saved records', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, {
      hidden: true, events: {}, focus() {},
      addEventListener(name, callback) { this.events[name] = callback; },
    });
    return nodes.get(id);
  };
  const messages = [];
  const handlers = {};
  let reloaded = false;
  await runInNewContext(script.replace("import('./app.js')",
    "Promise.reject(new SyntaxError('missing importRoutineShare'))"), {
    document: { getElementById: get, querySelector: get },
    localStorage: { getItem: () => 'en', setItem() { assert.fail('Startup recovery must not change user data'); } },
    navigator: { language: 'en', serviceWorker: {
      async register() {
        return { async update() {}, waiting: { postMessage: message => messages.push(message.type) } };
      },
      addEventListener(name, callback) { handlers[name] = callback; },
    } },
    location: { reload() { reloaded = true; } },
    console: { error() {} },
  });
  assert.equal(get('startup-error').hidden, false);
  assert.equal(get('main-nav').hidden, true);
  assert.equal(get('startup-title').textContent, 'Move could not start');
  await get('startup-retry').events.click();
  assert.deepEqual(messages, ['APPLY_UPDATE']);
  handlers.controllerchange();
  assert.equal(reloaded, true);
});


test('approved artwork covers every built-in movement without duplicate files', async () => {
  const inventory = JSON.parse(await readFile(new URL('./illustration-prototypes/strength-65/inventory.json', import.meta.url), 'utf8'));
  assert.equal(inventory.length, movements.length);
  assert.deepEqual(Object.keys(illustrationPaths).sort(), movements.map(item => item.id).sort());
  assert.equal(new Set(Object.values(illustrationPaths)).size, inventory.length);
  for (const { id, file } of inventory) {
    const original = new URL('./illustration-prototypes/strength-65/' + file, import.meta.url);
    const production = new URL(illustrationPaths[id], import.meta.url);
    assert.equal(production.href, new URL('./assets/illustrations/' + file.split('/').at(-1), import.meta.url).href);
    assert.deepEqual(await readFile(production), await readFile(original));
  }
});

test('suggested routines rotate without repeating, persist by local day and survive catalog edits', () => {
  const random = () => 0;
  const ids = ['a', 'b', 'c'];
  const first = rotateSuggestion(null, ids, '2026-12-29', random);
  assert.deepEqual(new Set(first.order), new Set(ids));
  assert.equal(rotateSuggestion(first, [...ids, 'd'], first.day, random), first);
  const second = rotateSuggestion(first, ids, '2026-12-30', random);
  const third = rotateSuggestion(second, ids, '2026-12-31', random);
  assert.equal(new Set([first.current, second.current, third.current]).size, 3);
  assert.notEqual(rotateSuggestion(third, ids, '2027-01-01', random).current, third.current);
  assert.equal(rotateSuggestion(second, ['d'], second.day, random).current, 'd');
  assert.equal(rotateSuggestion(second, [], second.day, random), null);
});

test('QA-016 calendar periods use local Monday and month boundaries', () => {
  const anchor = new Date(2026, 11, 31, 19);
  const week = calendarPeriod(anchor, 'week');
  assert.equal(localDay(week.start), '2026-12-28');
  assert.equal(localDay(week.end), '2027-01-04');
  const month = calendarPeriod(anchor, 'month', -1);
  assert.equal(localDay(month.start), '2026-11-01');
  assert.equal(localDay(month.end), '2026-12-01');
});
