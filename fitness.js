import { movements, readBackup, mergeBackup, activityTypes, activityLabels, presetTypes, localDay, localTime, activeWeight, saveWeight, addActivity } from './fitness-data.js';
import { createTimer } from './timer.js';
import { drawPose } from './poses.js';
import { exercisePoses } from './exercise-poses.js';
import { drawProgressChart, measurementPoints, timedActivityByDay } from './progress-charts.js';
import { holdSteps, sideCue, buildRoutine, routines } from './routines.js';
import { swapGroups } from './exercises.js';

const byId = id => document.getElementById(id);
const key = 'stretch-fitness-v1';
const movementById = new Map(movements.map(movement => [movement.id, movement]));
const exerciseCatalog = movements.filter(movement => movement.area);
const isStretch = id => movementById.get(id)?.equipment === 'Stretch library';
const routineType = routine => routine.type ?? (routine.items.every(isStretch) ? 'stretch' : 'strength');
const stretchCatalog = Object.fromEntries(movements.filter(movement => isStretch(movement.id))
  .map(({ pose, name, position, cue, side }) => [pose, [name, position, cue, Boolean(side)]]));
const activityName = id => activityLabels[id] ?? presetTypes[id] ?? (id === 'bodyweight' ? 'Body weight' : movementById.get(id)?.name);
const activityKey = entry => entry.activityLabel ? 'other:' + entry.activityLabel.toLocaleLowerCase() : entry.movement;
const entryDay = entry => entry.day ?? localDay(new Date(entry.date));
const durationText = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const dateText = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const displayDay = (day, options = { dateStyle: 'medium' }) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, options);
const weightText = kg => kg.toLocaleString(undefined, { maximumFractionDigits: 3 }) + ' kg';
const minutesText = seconds => (seconds / 60).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' min';
const compareWeights = (a, b) => (b.day + b.time).localeCompare(a.day + a.time) || Date.parse(b.date) - Date.parse(a.date);

function button(label, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = label;
  control.addEventListener('click', action);
  return control;
}

function option(value, label) {
  return new Option(label, value);
}

export function initFitness({ show, unlockAudio, playChime, renderPresets = () => {}, openStretch = () => {} }) {
  const status = byId('fitness-status');
  const card = byId('exercise-card');
  const progress = byId('history-progress');
  const charts = [];
  function redrawCharts() {
    for (const { canvas, points, options } of charts) drawProgressChart(canvas, points, options);
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(redrawCharts).observe(progress);
  const field = name => byId('exercise-' + name);
  const empty = () => ({ version: 1, entries: [], routines: [], steps: {} });
  let data = empty();
  let readable = true;
  let draft = [];
  let editId;
  let editingPreset;
  let editorType = 'strength';
  let pickedRoutine;
  let active;
  let run;
  let hold;
  let phases;
  let lastPhase;
  let lastSecond;
  let rideStart;
  let rideElapsed = 0;
  let timedActivity;
  let rideFrame;
  let undoId;
  let weightEditId;
  let weightReplaceId;
  let fitnessPanel = 'exercises';
  let nextDay;

  function refreshData() {
    try {
      const saved = localStorage.getItem(key);
      data = saved ? readBackup(JSON.parse(saved)) : empty();
      readable = true;
    } catch {
      readable = false;
      status.textContent = 'The saved activity log could not be opened.';
    }
  }

  function persist(change, message) {
    refreshData();
    if (!readable) return false;
    try {
      const changed = change(data);
      if (!changed) return false;
      const next = readBackup(changed);
      localStorage.setItem(key, JSON.stringify(next));
      data = next;
      status.textContent = message;
      renderToday();
      renderHistory();
      renderWeightHistory();
      renderRoutines();
      return true;
    } catch {
      status.textContent = 'Could not save. Check that browser storage is available and try again.';
      return false;
    }
  }

  function log(movement, details, id = crypto.randomUUID()) {
    const entry = { id, date: new Date().toISOString(), movement, ...details };
    return persist(current => addActivity(current, entry), 'Saved to your activity log.');
  }

  function activityRow(entry, showDate) {
    const row = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = entry.activityLabel ?? entry.routineName ?? activityName(entry.movement);
    const detail = document.createElement('p');
    const result = entry.seconds ? durationText(entry.seconds) : entry.reps ? entry.sets + ' × ' + entry.reps + ' reps' : '';
    const date = showDate ? (entry.day ? [displayDay(entry.day), entry.time].filter(Boolean).join(' · ') : dateText(entry.date)) : '';
    const side = entry.side === 'Both' ? 'Both sides' : entry.side;
    detail.textContent = [date, result, entry.distance === undefined ? '' : entry.distance.toLocaleString() + ' km',
      side, entry.kg === undefined ? '' : weightText(entry.kg), entry.note,
      entry.inactive ? 'Duplicate saved for review' : ''].filter(Boolean).join(' · ');
    row.append(title);
    if (detail.textContent) row.append(detail);
    return row;
  }

  function renderToday() {
    const now = new Date();
    const day = localDay(now);
    nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const entries = data.entries.filter(entry => entryDay(entry) === day && !entry.inactive);
    const total = entries.reduce((sum, entry) => sum + (entry.seconds ?? 0), 0);
    byId('home-title').textContent = displayDay(day, { weekday: 'long', month: 'long', day: 'numeric' });
    const latest = data.entries.filter(entry => entry.movement === 'bodyweight' && !entry.inactive).sort(compareWeights)[0];
    byId('today-weight').textContent = latest ? weightText(latest.kg) : 'Log first weight';
    const target = data.goalMinutes ?? 30;
    const meter = byId('today-goal-meter');
    meter.hidden = !target;
    byId('today-minutes').textContent = target
      ? minutesText(total).replace(/ min$/, '') + ' / ' + target + ' min' : minutesText(total);
    if (target) {
      meter.max = target;
      meter.value = Math.min(total / 60, target);
      meter.setAttribute('aria-valuetext', minutesText(total) + ' of ' + target + ' minutes');
    }
    const steps = data.steps[day];
    byId('today-steps').textContent = steps === undefined ? 'Enter steps' : steps.toLocaleString();
  }

  function renderExercises() {
    const equipment = field('equipment').value;
    const area = field('area').value;
    const matching = exerciseCatalog.filter(item => (!equipment || item.equipment.startsWith(equipment)) && (!area || item.area === area));
    byId('exercise-list').replaceChildren(...matching.map(item => {
      const row = button(item.name + ' · ' + item.equipment, () => openMovement(item.id));
      return row;
    }));
  }

  function filteredEntries(panel) {
    const filter = byId(panel + '-filter');
    const choice = filter.value;
    const available = new Map(data.entries.map(row => [activityKey(row), row.activityLabel ?? activityName(row.movement)]));
    if (panel === 'progress') available.set('bodyweight', 'Body weight');
    filter.replaceChildren(option('', 'All activity'), ...Array.from(available, ([id, label]) => option(id, label)));
    filter.value = available.has(choice) ? choice : '';
    const days = Number(byId(panel + '-range').value);
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - days + 1);
    return data.entries.filter(entry => (panel !== 'progress' || !entry.inactive) && (!filter.value || activityKey(entry) === filter.value)
      && (!days || entryDay(entry) >= localDay(cutoff)))
      .sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || Date.parse(b.date) - Date.parse(a.date));
  }

  function renderHistory() {
    byId('history-list').replaceChildren(...filteredEntries('history').map(entry => activityRow(entry, true)));
    const cardio = data.entries.filter(entry => Object.hasOwn(activityTypes, entry.movement))
      .sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || Date.parse(b.date) - Date.parse(a.date));
    byId('cardio-log').replaceChildren(...cardio.map(entry => activityRow(entry, true)));
    byId('cardio-empty').hidden = Boolean(cardio.length);
    const entries = filteredEntries('progress');
    const choice = byId('progress-filter').value;
    progress.replaceChildren();
    charts.length = 0;
    if (!entries.length) progress.textContent = data.entries.length ? 'No entries in this date range.' : 'No activity logged yet.';
    else if (!choice) {
      renderProgress('Timed activity by day', timedActivityByDay(entries), 'min', { daily: true });
      renderProgress('Body weight', measurementPoints(entries.filter(entry => entry.movement === 'bodyweight'), entry => entry.kg),
        'kg', { trend: true, zoom: true });
      const help = document.createElement('p');
      help.textContent = 'Choose an activity under Show to see its individual progress.';
      progress.append(help);
    }
    else {
      const bodyWeight = choice === 'bodyweight';
      renderProgress(bodyWeight ? 'Body weight' : 'Weight per dumbbell', measurementPoints(entries, entry => entry.kg),
        'kg', { trend: true, zoom: bodyWeight });
      renderProgress('Total reps', measurementPoints(entries, entry => entry.sets * entry.reps), 'reps');
      renderProgress('Time per entry', measurementPoints(entries, entry => entry.seconds / 60), 'min');
      if (choice === 'cycling' || choice === 'walk') {
        renderProgress(choice === 'cycling' ? 'Distance per ride' : 'Distance per walk', measurementPoints(entries, entry => entry.distance), 'km');
      }
    }
    redrawCharts();
  }

  function clearWeightConflict() {
    weightReplaceId = undefined;
    byId('weight-conflict').textContent = '';
    byId('weight-resolve').hidden = true;
  }

  function openWeight(entry, today = false) {
    refreshData();
    const selected = entry ?? (today ? activeWeight(data.entries, localDay()) : undefined);
    const now = new Date();
    weightEditId = selected?.id;
    byId('weight-title').textContent = selected ? 'Edit weight' : 'Log weight';
    byId('weight-date').value = selected?.day ?? localDay(now);
    byId('weight-time').value = selected?.time ?? localTime(now);
    byId('bodyweight-value').value = selected?.kg ?? '';
    clearWeightConflict();
    byId('weight-card').showModal();
  }

  function applyWeight(replaceId) {
    const day = byId('weight-date').value;
    const time = byId('weight-time').value;
    const date = new Date(day + 'T' + time);
    if (!Number.isFinite(date.getTime())) return;
    const weight = { id: crypto.randomUUID(), date: date.toISOString(), day, time, kg: Number(byId('bodyweight-value').value) };
    let conflict;
    const saved = persist(current => {
      const result = saveWeight(current, weight, { editId: weightEditId, replaceId });
      if (result.conflict) {
        conflict = result.conflict;
        return null;
      }
      return result.data;
    }, 'Weight saved.');
    if (saved) {
      byId('weight-card').close();
      byId('today-status').textContent = 'Weight saved.';
    } else if (conflict) {
      weightReplaceId = conflict.id;
      byId('weight-conflict').textContent = displayDay(conflict.day) + ' already has '
        + weightText(conflict.kg) + ' at ' + conflict.time + '. '
        + (weightEditId ? 'You can keep that entry for review and make this one active.' : 'You can update that entry.');
      byId('weight-resolve').textContent = weightEditId ? 'Make this entry active' : 'Update existing entry';
      byId('weight-resolve').hidden = false;
    } else {
      byId('weight-conflict').textContent = status.textContent;
    }
  }

  function renderWeightHistory() {
    const entries = data.entries.filter(entry => entry.movement === 'bodyweight').sort(compareWeights);
    const conflicts = entries.filter(entry => entry.inactive).length;
    const hasToday = Boolean(activeWeight(entries, localDay()));
    byId('history-weight').textContent = hasToday ? "Edit today's weight" : 'Log weight';
    byId('weight-other-date').hidden = !hasToday;
    byId('weight-table-wrap').hidden = !entries.length;
    byId('weight-review').textContent = !entries.length ? 'No weigh-ins yet.' : conflicts
      ? 'Duplicate entries are kept for review. Edit one to move it to another date or make it active.' : '';
    byId('weight-history').replaceChildren(...entries.map(entry => {
      const row = document.createElement('tr');
      for (const value of [displayDay(entry.day), entry.time, weightText(entry.kg) + (entry.inactive ? ' · Review' : '')]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      const actions = document.createElement('td');
      const description = weightText(entry.kg) + ' on ' + displayDay(entry.day) + ' at ' + entry.time;
      const edit = button('Edit', () => openWeight(entry));
      edit.setAttribute('aria-label', 'Edit ' + description);
      const remove = button('Delete', () => {
        if (window.confirm('Delete the weight entry of ' + description + '?')) {
          persist(current => ({ ...current, entries: current.entries.filter(item => item.id !== entry.id) }), 'Weight deleted.');
        }
      });
      remove.setAttribute('aria-label', 'Delete ' + description);
      actions.append(edit, remove);
      row.append(actions);
      return row;
    }));
  }

  function renderProgress(metric, points, unit, options = {}) {
    if (!points.length) return;
    const chart = document.createElement('section');
    chart.className = 'history-chart';
    const title = document.createElement('h3');
    title.textContent = metric + ' (' + unit + ')';
    const latest = points.at(-1);
    const summary = document.createElement('p');
    const valueText = value => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value) + ' ' + unit;
    summary.textContent = 'Latest · ' + valueText(latest.value) + ' · ' + new Date(latest.time).toLocaleDateString()
      + (options.zoom ? ' · Weight axis zoomed to your measurements' : '');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const details = document.createElement('details');
    const label = document.createElement('summary');
    label.textContent = 'Chart data (' + points.length + ')';
    const list = document.createElement('ol');
    for (const { time, value } of points) {
      const row = document.createElement('li');
      row.textContent = (options.daily ? new Date(time).toLocaleDateString() : dateText(time)) + ' · ' + valueText(value);
      list.append(row);
    }
    details.append(label, list);
    chart.append(title, summary, canvas, details);
    progress.append(chart);
    charts.push({ canvas, points, options });
  }

  function renderDraft() {
    byId('custom-draft').replaceChildren(...draft.map((item, index) => {
      const row = document.createElement('li');
      row.textContent = movementById.get(item.id).name;
      if (editingPreset) {
        const label = document.createElement('label');
        label.textContent = movementById.get(item.id).side ? 'Seconds per side' : 'Seconds';
        const duration = document.createElement('input');
        duration.type = 'number';
        duration.min = 1;
        duration.max = 300;
        duration.required = true;
        duration.value = item.seconds;
        duration.addEventListener('input', () => { item.seconds = Number(duration.value); });
        label.append(duration);
        row.append(label);
      }
      const actions = document.createElement('div');
      actions.className = 'fitness-nav';
      function move(offset) {
        const other = index + offset;
        [draft[index], draft[other]] = [draft[other], draft[index]];
        renderDraft();
      }
      const up = button('Move up', () => move(-1));
      const down = button('Move down', () => move(1));
      up.disabled = index === 0;
      down.disabled = index === draft.length - 1;
      actions.append(up, down, button('Remove', () => { draft.splice(index, 1); renderDraft(); }));
      row.append(actions);
      return row;
    }));
  }

  function clearDraft() {
    draft = [];
    editId = undefined;
    byId('routine-form').reset();
    renderDraft();
  }

  function prepareEditor(type, preset) {
    editorType = type;
    editingPreset = preset;
    clearDraft();
    byId('routine-editor-title').textContent = preset ? 'Edit stretch preset' : 'Build a ' + type + ' routine';
    byId('custom-clear').textContent = preset ? 'Restore draft' : 'Clear draft';
    byId('editor-saved-title').hidden = Boolean(preset);
    byId('custom-list').hidden = Boolean(preset);
    byId('custom-movement').replaceChildren(...movements.filter(movement => isStretch(movement.id) === (type === 'stretch'))
      .map(movement => option(movement.id, movement.name)));
    if (preset) {
      byId('custom-name').value = preset.name;
      draft = preset.sequence.map(item => {
        const [pose, seconds = 30] = Array.isArray(item) ? item : [item];
        return { id: 'stretch-' + pose, seconds };
      });
      renderDraft();
    }
  }

  function renderRoutines() {
    function routineRow(routine) {
      const row = button('', () => previewRoutine(routine));
      row.className = 'preset';
      const title = document.createElement('strong');
      title.textContent = routine.name;
      const duration = document.createElement('span');
      if (routineType(routine) === 'stretch') {
        const seconds = routine.items.flatMap(id => holdSteps(30, movementById.get(id).side ? 'Both' : ''))
          .reduce((total, step) => total + step.seconds, 0);
        duration.textContent = '≈ ' + (seconds / 60).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' min';
      }
      const arrow = document.createElement('span');
      arrow.textContent = '→';
      arrow.setAttribute('aria-hidden', 'true');
      row.append(title, duration, arrow);
      return row;
    }
    const matching = type => data.routines.filter(routine => routineType(routine) === type).map(routineRow);
    byId('custom-list').replaceChildren(...matching(editorType));
    byId('stretch-routines').replaceChildren(...matching('stretch'));
    byId('strength-routines').replaceChildren(...matching('strength'));
    byId('strength-empty').hidden = data.routines.some(routine => routineType(routine) === 'strength');
    renderPresets(routines.map(routine => {
      const preset = data.presets?.[routine.minutes];
      return preset ? { ...buildRoutine({ ...preset, minutes: routine.minutes }, stretchCatalog), edited: true } : routine;
    }));
  }

  function previewRoutine(routine) {
    pickedRoutine = routine;
    openFitness('routine');
    byId('fitness-title').textContent = routine.name;
    byId('saved-routine-items').replaceChildren(...routine.items.map(id => {
      const item = document.createElement('li');
      item.textContent = movementById.get(id).name;
      return item;
    }));
    byId('saved-routine-duration-note').hidden = routineType(routine) !== 'stretch';
  }

  byId('saved-routine-start').onclick = () => {
    run = { routine: pickedRoutine, index: 0 };
    openMovement(pickedRoutine.items[0]);
  };
  byId('saved-routine-edit').onclick = () => {
    const routine = pickedRoutine;
    prepareEditor(routineType(routine));
    editId = routine.id;
    draft = routine.items.map(id => ({ id }));
    byId('custom-name').value = routine.name;
    openFitness('custom');
    renderDraft();
    byId('custom-name').focus();
  };
  byId('saved-routine-back').onclick = () => {
    if (routineType(pickedRoutine) === 'stretch') openStretch();
    else openFitness('strength');
  };

  function openMovement(id) {
    refreshData();
    active = movementById.get(id);
    hold = undefined;
    phases = undefined;
    lastPhase = undefined;
    lastSecond = undefined;
    byId('exercise-form').reset();
    const timed = active.mode === 'seconds';
    field('title').textContent = active.name;
    const alternatives = swapGroups.find(group => group.some(([variantId]) => variantId === id));
    field('swap-label').hidden = !alternatives;
    field('swap').replaceChildren(...(alternatives ?? []).map(([variantId, label]) =>
      option(variantId, label + ' · ' + movementById.get(variantId).name)));
    field('swap').value = id;
    const last = data.entries.filter(entry => entry.movement === id).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
    field('last').hidden = !last;
    if (last) {
      const measure = last.seconds ? durationText(last.seconds) : last.sets + ' × ' + last.reps + ' reps';
      field('last').textContent = ['Last logged', measure, last.kg === undefined ? '' : last.kg + ' kg'].filter(Boolean).join(' · ');
    }
    field('position').textContent = run
      ? run.routine.name + ' · ' + (run.index + 1) + ' of ' + run.routine.items.length
      : active.equipment;
    field('reps-label').hidden = timed;
    field('sets-label').hidden = timed;
    field('reps').required = !timed;
    field('sets').required = !timed;
    field('seconds-label').hidden = !timed;
    field('seconds-caption').textContent = active.side ? 'Seconds per side' : 'Seconds';
    field('side-label').hidden = !active.side;
    field('side-phase').hidden = !active.side;
    field('side-phase').textContent = '';
    field('side').value = 'Both';
    field('seconds').required = timed;
    field('seconds').disabled = false;
    field('weight-label').hidden = !active.equipment.startsWith('Dumbbells');
    field('timing').hidden = !timed;
    field('skip').hidden = !run;
    field('close').textContent = run ? 'End routine' : 'Close';
    field('save').textContent = run ? 'Log & continue' : 'Log exercise';
    field('status').textContent = '';
    paintHold();
    if (!card.open) card.showModal();
    paintMovement();
  }

  function paintMovement(side = active.side && (field('side').value === 'Right' ? 'Right' : 'Left')) {
    field('cue').textContent = sideCue(active.cue, side);
    const poses = exercisePoses[active.id] ?? [['Hold position', { floor: active.floor }]];
    field('diagrams').classList.toggle('paired', poses.length === 2);
    field('second-frame').hidden = poses.length !== 2;
    poses.forEach(([caption, frame], index) => {
      const position = index + 1;
      field('pose-label-' + position).textContent = caption;
      drawPose(field('pose-' + position), active.pose, side, frame.floor, frame.joints ? frame : undefined);
    });
  }

  function advance() {
    if (run && ++run.index < run.routine.items.length) openMovement(run.routine.items[run.index]);
    else {
      if (run) status.textContent = 'Routine complete.';
      card.close();
    }
  }

  function paintHold(tick = false) {
    const state = hold?.read();
    const step = state && phases[state.index];
    const done = Boolean(state && !step);
    const seconds = state?.seconds ?? Number(field('seconds').value);
    if (tick && state) {
      if (phases[lastPhase]?.kind === 'hold' && state.index !== lastPhase) playChime(true);
      else if (step?.kind === 'hold' && state.running && seconds >= 1 && seconds <= 3
          && (seconds !== lastSecond || state.index !== lastPhase)) playChime();
    }
    if (step?.side && state.index !== lastPhase) paintMovement(step.side);
    lastPhase = state?.index;
    lastSecond = seconds;
    const phase = step?.name ?? (step?.side ? step.side + ' side' : '');
    if (field('side-phase').textContent !== phase) field('side-phase').textContent = phase;
    const countdown = durationText(seconds);
    if (field('clock').textContent !== countdown) field('clock').textContent = countdown;
    field('timer-toggle').textContent = done ? 'Start again' : state?.running ? 'Pause' : hold ? 'Resume' : 'Start timer';
    field('seconds').disabled = Boolean(hold && !done);
    field('side').disabled = field('seconds').disabled;
    field('swap').disabled = Boolean(hold && !done);
    field('save').disabled = Boolean(hold && !done);
  }

  function paintRide() {
    const elapsed = Math.max(0, rideElapsed + (rideStart === undefined ? 0 : Date.now() - rideStart));
    const seconds = Math.max(0, Math.floor(elapsed / 1000));
    const active = rideStart !== undefined;
    byId('ride-time').textContent = durationText(seconds) + '.' + String(elapsed % 1000).padStart(3, '0');
    const label = active ? 'Pause stopwatch' : rideElapsed ? 'Resume stopwatch' : 'Start stopwatch';
    byId('ride-toggle').setAttribute('aria-label', label);
    byId('ride-toggle').title = label;
    byId('ride-toggle-icon').textContent = active ? 'Ⅱ' : '▶';
    byId('ride-reset').disabled = !active && !rideElapsed;
    byId('ride-save').disabled = seconds === 0;
    return seconds;
  }

  function animateRide() {
    rideFrame = undefined;
    if (rideStart === undefined) return;
    paintRide();
    rideFrame = requestAnimationFrame(animateRide);
  }

  function resetRide() {
    rideElapsed = 0;
    rideStart = undefined;
    paintRide();
  }

  function updateActivityFields() {
    const type = byId('activity-type').value;
    const hasDistance = type === 'cycling' || type === 'walk';
    byId('activity-distance-label').hidden = !hasDistance;
    byId('activity-distance').disabled = !hasDistance;
    const other = type === 'other';
    byId('activity-label-wrap').hidden = !other;
    byId('activity-label').disabled = !other;
    byId('activity-label').required = other;
  }

  function openActivity(type = 'walk', elapsedSeconds) {
    byId('activity-form').reset();
    timedActivity = elapsedSeconds === undefined ? undefined : String(Number((elapsedSeconds / 60).toFixed(4)));
    byId('activity-type').value = type;
    byId('activity-date').value = localDay();
    byId('activity-minutes').value = timedActivity ?? '';
    byId('activity-distance').value = '';
    byId('activity-label').value = '';
    byId('activity-status').textContent = '';
    updateActivityFields();
    byId('activity-card').showModal();
  }

  for (const [type, name] of Object.entries(activityTypes)) byId('activity-type').append(option(type, name));
  for (const minutes of [10, 15, 30, 45, 60]) {
    byId('quick-durations').append(button(minutes + ' min', () => { byId('activity-minutes').value = minutes; }));
  }
  byId('quick-activity').onclick = () => openActivity();
  byId('activity-type').onchange = updateActivityFields;
  byId('close-activity').onclick = () => byId('activity-card').close();
  byId('activity-form').onsubmit = event => {
    event.preventDefault();
    if (!byId('activity-card').open) return;
    const movement = byId('activity-type').value;
    const day = byId('activity-date').value;
    const minutes = byId('activity-minutes').value;
    const note = byId('activity-note').value.trim();
    const distance = byId('activity-distance').value;
    const activityLabel = byId('activity-label').value.trim();
    if (movement === 'other' && !activityLabel) {
      byId('activity-status').textContent = 'Enter a name for the activity.';
      return;
    }
    if (log(movement, { day, seconds: minutes === '' ? undefined : Math.round(Number(minutes) * 60), note: note || undefined,
      distance: ['cycling', 'walk'].includes(movement) && distance !== '' ? Number(distance) : undefined,
      activityLabel: movement === 'other' ? activityLabel : undefined })) {
      if (timedActivity !== undefined) resetRide();
      byId('today-status').textContent = 'Activity saved.';
      byId('activity-card').close();
    } else byId('activity-status').textContent = status.textContent;
  };
  function displaySteps() {
    const value = data.steps[byId('steps-date').value];
    byId('steps-total').value = value === undefined ? '' : String(value);
  }
  byId('open-steps').onclick = () => {
    refreshData();
    byId('steps-date').value = localDay();
    displaySteps();
    byId('steps-status').textContent = '';
    byId('steps-card').showModal();
  };
  byId('steps-date').onchange = displaySteps;
  byId('close-steps').onclick = () => byId('steps-card').close();
  byId('steps-form').onsubmit = event => {
    event.preventDefault();
    const day = byId('steps-date').value;
    const total = Number(byId('steps-total').value);
    if (persist(current => ({ ...current, steps: { ...current.steps, [day]: total } }), 'Steps saved.')) {
      byId('today-status').textContent = 'Steps saved.';
      byId('steps-card').close();
    } else byId('steps-status').textContent = status.textContent;
  };
  byId('undo-preset').onclick = () => {
    if (undoId && persist(current => ({ ...current, entries: current.entries.filter(entry => entry.id !== undoId) }), 'Preset log undone.')) {
      undoId = undefined;
      byId('undo-preset').hidden = true;
      byId('preset-log-status').textContent = 'Log removed.';
    }
  };

  for (const area of new Set(exerciseCatalog.map(item => item.area))) field('area').append(option(area, area));
  prepareEditor('strength');
  field('area').addEventListener('change', renderExercises);
  field('equipment').addEventListener('change', renderExercises);
  function selectFitnessPanel(panel) {
    fitnessPanel = panel;
    for (const name of ['strength', 'exercises', 'custom', 'routine', 'cardio', 'weight', 'history', 'progress']) byId('fitness-' + name).hidden = name !== panel;
    for (const tab of document.querySelectorAll('[data-fitness]')) tab.setAttribute('aria-pressed', tab.dataset.fitness === panel);
    redrawCharts();
  }
  function openFitness(panel) {
    refreshData();
    renderExercises();
    renderRoutines();
    renderHistory();
    renderWeightHistory();
    selectFitnessPanel(panel);
    const libraryPanel = ['exercises', 'custom', 'strength', 'routine'].includes(panel);
    byId('fitness-tabs').hidden = panel !== 'exercises';
    byId('fitness-title').textContent = { strength: 'Strength', custom: 'Custom routines', routine: pickedRoutine?.name, history: 'History', progress: 'Progress', cardio: 'Cardio', weight: 'Body weight' }[panel]
      ?? 'Exercise library';
    show('fitness', 'fitness-title', libraryPanel ? 'library' : panel === 'weight' ? 'history' : panel === 'cardio' ? 'home' : panel);
    redrawCharts();
  }
  byId('browse-fitness').addEventListener('click', () => openFitness('strength'));
  byId('strength-library').onclick = () => openFitness('exercises');
  byId('strength-custom').onclick = () => { prepareEditor('strength'); openFitness('custom'); };
  byId('editor-back').onclick = () => { if (editorType === 'stretch') openStretch(); else openFitness('strength'); };
  byId('library-exercises').onclick = () => openFitness('exercises');
  byId('quick-cardio').onclick = () => openFitness('cardio');
  byId('stretch-custom').onclick = () => { prepareEditor('stretch'); openFitness('custom'); };
  byId('history-open-weight').onclick = () => openFitness('weight');
  byId('weight-progress').onclick = () => {
    openFitness('progress');
    byId('progress-filter').value = 'bodyweight';
    renderHistory();
  };
  byId('nav-history').onclick = () => openFitness('history');
  byId('nav-progress').onclick = () => openFitness('progress');
  for (const tab of document.querySelectorAll('[data-fitness]')) {
    tab.addEventListener('click', () => {
      if (fitnessPanel === tab.dataset.fitness) return;
      if (tab.dataset.fitness === 'custom') prepareEditor('strength');
      openFitness(tab.dataset.fitness);
    });
  }
  byId('custom-add').onclick = () => {
    if (draft.length === 100) return;
    draft.push({ id: byId('custom-movement').value, seconds: 30 });
    renderDraft();
  };
  byId('custom-clear').onclick = () => prepareEditor(editorType, editingPreset);
  byId('routine-form').onsubmit = event => {
    event.preventDefault();
    const name = byId('custom-name').value.trim();
    if (!name || !draft.length) {
      status.textContent = 'Enter a name and add at least one movement.';
      return;
    }
    if (editingPreset) {
      const key = editingPreset.minutes;
      const preset = { name, sequence: draft.map(item => [movementById.get(item.id).pose, item.seconds]) };
      if (persist(current => ({ ...current, presets: { ...current.presets, [key]: preset } }), 'Preset saved.')) {
        prepareEditor('stretch');
        openStretch();
      }
      return;
    }
    const routine = { id: editId ?? crypto.randomUUID(), name, type: editorType, items: draft.map(item => item.id) };
    if (persist(current => ({ ...current, routines: [...current.routines.filter(item => item.id !== routine.id), routine] }), 'Routine saved.')) {
      clearDraft();
      if (editorType === 'stretch') openStretch();
      else openFitness('strength');
    }
  };
  byId('exercise-form').onsubmit = event => {
    event.preventDefault();
    const details = active.mode === 'seconds'
      ? { seconds: Number(field('seconds').value) }
      : { sets: Number(field('sets').value), reps: Number(field('reps').value) };
    if (active.side) {
      details.side = field('side').value;
      if (details.side === 'Both') details.seconds *= 2;
    }
    if (!field('weight-label').hidden && field('weight').value !== '') details.kg = Number(field('weight').value);
    if (log(active.id, details)) advance();
    else field('status').textContent = status.textContent;
  };
  field('skip').onclick = advance;
  field('close').onclick = () => card.close();
  card.addEventListener('close', () => {
    if (card.open) return;
    hold = undefined;
    run = undefined;
  });
  field('seconds').oninput = () => {
    hold = undefined;
    paintHold();
  };
  field('swap').onchange = () => openMovement(field('swap').value);
  field('side').onchange = () => { hold = undefined; paintHold(); paintMovement(); };
  field('timer-toggle').onclick = () => {
    if (!field('seconds').checkValidity() && !field('seconds').disabled) {
      field('seconds').reportValidity();
      return;
    }
    const state = hold?.read();
    if (state?.running) hold.pause();
    else {
      unlockAudio();
      if (!hold || state.index === phases.length) {
        phases = holdSteps(Number(field('seconds').value), active.side ? field('side').value : '');
        hold = createTimer(phases);
        lastPhase = undefined;
      }
      hold.resume();
    }
    paintHold();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && hold?.read().running) { hold.pause(); paintHold(); }
  });
  window.addEventListener('blur', () => {
    if (hold?.read().running) { hold.pause(); paintHold(); }
  });
  setInterval(() => {
    if (card.open && hold && lastSecond !== 0 && !document.hidden) paintHold(true);
    if (rideStart !== undefined && rideFrame === undefined) paintRide();
    if (Date.now() >= nextDay) { renderToday(); renderWeightHistory(); }
  }, 100);
  byId('bodyweight-form').onsubmit = event => {
    event.preventDefault();
    applyWeight();
  };
  byId('quick-weight').onclick = () => openFitness('weight');
  byId('history-weight').onclick = () => openWeight(undefined, true);
  byId('weight-other-date').onclick = () => openWeight();
  byId('close-weight').onclick = () => byId('weight-card').close();
  byId('weight-resolve').onclick = () => {
    if (weightReplaceId && byId('bodyweight-form').reportValidity()) applyWeight(weightReplaceId);
  };
  for (const id of ['weight-date', 'weight-time', 'bodyweight-value']) byId(id).oninput = clearWeightConflict;
  function saveGoal(value) {
    if (persist(current => ({ ...current, goalMinutes: value }), value ? 'Activity goal saved.' : 'Activity goal disabled.')) {
      byId('options-card').close();
    } else byId('goal-status').textContent = status.textContent;
  }
  byId('goal-form').onsubmit = event => {
    event.preventDefault();
    saveGoal(Number(byId('goal-minutes').value));
  };
  byId('disable-goal').onclick = () => saveGoal(0);
  byId('ride-toggle').onclick = () => {
    if (rideStart === undefined) {
      rideStart = Date.now();
      if (rideFrame === undefined && typeof requestAnimationFrame === 'function') rideFrame = requestAnimationFrame(animateRide);
    }
    else {
      rideElapsed += Date.now() - rideStart;
      rideStart = undefined;
    }
    paintRide();
  };
  byId('ride-reset').onclick = resetRide;
  byId('ride-save').onclick = () => {
    const seconds = paintRide();
    if (!seconds) return;
    if (rideStart !== undefined) byId('ride-toggle').onclick();
    openActivity('cycling', Math.min(86400, seconds));
  };
  byId('history-filter').onchange = renderHistory;
  byId('history-range').onchange = renderHistory;
  byId('progress-filter').onchange = renderHistory;
  byId('progress-range').onchange = renderHistory;
  byId('backup-download').onclick = () => {
    refreshData();
    if (!readable) {
      byId('backup-status').textContent = status.textContent;
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stretch-app-backup.json';
    link.click();
    byId('backup-status').textContent = 'Backup exported.';
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  byId('backup-open').onclick = () => byId('backup-upload').click();
  byId('backup-upload').onchange = async event => {
    const input = event.target;
    try {
      const file = input.files[0];
      if (!file) return;
      const incoming = readBackup(JSON.parse(await file.text()));
      persist(current => mergeBackup(current, incoming), 'Backup imported. Existing entries and daily step totals were kept.');
      byId('backup-status').textContent = status.textContent;
    } catch (error) {
      byId('backup-status').textContent = 'Could not import: ' + error.message;
    } finally {
      input.value = '';
    }
  };
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    refreshData();
    renderToday();
    renderHistory();
    renderWeightHistory();
    renderRoutines();
  });
  refreshData();
  renderToday();
  renderRoutines();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
  return {
    redrawCharts, renderToday,
    loadOptions() {
      refreshData();
      byId('goal-minutes').value = data.goalMinutes ?? 30;
      byId('goal-status').textContent = '';
      byId('backup-status').textContent = '';
    },
    editPreset(preset) {
      prepareEditor('stretch', preset);
      openFitness('custom');
    },
    logPreset(id, minutes, seconds, routineName) {
      undoId = seconds > 0 && log('preset-' + minutes, { seconds, routineName }, id) ? id : undefined;
      byId('undo-preset').hidden = !undoId;
      byId('preset-log-status').textContent = undoId ? 'Logged to Today.' : seconds > 0 ? status.textContent : '';
    },
  };
}
