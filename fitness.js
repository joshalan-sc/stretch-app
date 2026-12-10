import { movements, readBackup, mergeBackup, activityTypes, presetTypes, localDay, addActivity } from './fitness-data.js';
import { createTimer } from './timer.js';
import { drawPose } from './poses.js';
import { exercisePoses } from './exercise-poses.js';
import { drawProgressChart, measurementPoints, timedActivityByDay } from './progress-charts.js';
import { holdSteps, sideCue } from './routines.js';
import { swapGroups } from './exercises.js';

const byId = id => document.getElementById(id);
const key = 'stretch-fitness-v1';
const movementById = new Map(movements.map(movement => [movement.id, movement]));
const exerciseCatalog = movements.filter(movement => movement.area);
const activityName = id => activityTypes[id] ?? presetTypes[id] ?? (id === 'bodyweight' ? 'Body weight' : movementById.get(id)?.name);
const entryDay = entry => entry.day ?? localDay(new Date(entry.date));
const durationText = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const dateText = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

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

export function initFitness({ show, unlockAudio, playChime }) {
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
  let active;
  let run;
  let hold;
  let phases;
  let lastPhase;
  let lastSecond;
  let rideStart;
  let rideElapsed = 0;
  let undoId;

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
      const next = readBackup(change(data));
      localStorage.setItem(key, JSON.stringify(next));
      data = next;
      status.textContent = message;
      renderToday();
      renderHistory();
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
    title.textContent = activityName(entry.movement);
    const detail = document.createElement('p');
    const result = entry.seconds ? durationText(entry.seconds) : entry.reps ? entry.sets + ' × ' + entry.reps + ' reps' : '';
    const date = showDate ? (entry.day ? new Date(entry.day + 'T12:00:00').toLocaleDateString() : dateText(entry.date)) : '';
    const side = entry.side === 'Both' ? 'Both sides' : entry.side;
    detail.textContent = [date, result, side, entry.kg === undefined ? '' : entry.kg + ' kg', entry.note].filter(Boolean).join(' · ');
    row.append(title);
    if (detail.textContent) row.append(detail);
    return row;
  }

  function renderToday() {
    const day = localDay();
    const entries = data.entries.filter(entry => entryDay(entry) === day).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const total = entries.reduce((sum, entry) => sum + (entry.seconds ?? 0), 0);
    byId('today-minutes').textContent = total ? 'Timed activity · ' + (total / 60).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' min' : '';
    const steps = data.steps[day];
    byId('today-steps').textContent = steps === undefined ? 'Steps' : steps.toLocaleString() + ' steps';
    byId('open-steps').textContent = steps === undefined ? 'Enter steps' : 'Edit steps';
    byId('today-list').replaceChildren(...entries.map(entry => activityRow(entry, false)));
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

  function renderHistory() {
    const filter = byId('history-filter');
    const choice = filter.value;
    const available = [...new Set(data.entries.map(row => row.movement))];
    filter.replaceChildren(option('', 'All activity'), ...available.map(id => option(id, activityName(id))));
    filter.value = available.includes(choice) ? choice : '';
    const days = Number(byId('history-range').value);
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - days + 1);
    const entries = data.entries.filter(entry => (!filter.value || entry.movement === filter.value)
      && (!days || entryDay(entry) >= localDay(cutoff)))
      .sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || Date.parse(b.date) - Date.parse(a.date));
    byId('history-list').replaceChildren(...entries.map(entry => activityRow(entry, true)));
    progress.replaceChildren();
    charts.length = 0;
    if (!entries.length) progress.textContent = data.entries.length ? 'No entries in this date range.' : 'No activity logged yet.';
    else if (!filter.value) {
      renderProgress('Timed activity by day', timedActivityByDay(entries), 'min', { daily: true });
      renderProgress('Body weight', measurementPoints(entries.filter(entry => entry.movement === 'bodyweight'), entry => entry.kg),
        'kg', { trend: true, zoom: true });
      const help = document.createElement('p');
      help.textContent = 'Choose an activity under Show to see its individual progress.';
      progress.append(help);
    }
    else {
      const bodyWeight = filter.value === 'bodyweight';
      renderProgress(bodyWeight ? 'Body weight' : 'Weight per dumbbell', measurementPoints(entries, entry => entry.kg),
        'kg', { trend: true, zoom: bodyWeight });
      renderProgress('Total reps', measurementPoints(entries, entry => entry.sets * entry.reps), 'reps');
      renderProgress('Time per entry', measurementPoints(entries, entry => entry.seconds / 60), 'min');
    }
    redrawCharts();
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
    byId('custom-draft').replaceChildren(...draft.map((id, index) => {
      const row = document.createElement('li');
      row.textContent = movementById.get(id).name;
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

  function renderRoutines() {
    byId('custom-list').replaceChildren(...data.routines.map(routine => {
      const row = document.createElement('article');
      const title = document.createElement('strong');
      title.textContent = routine.name;
      const details = document.createElement('p');
      details.textContent = routine.items.map(id => movementById.get(id).name).join(' · ');
      const actions = document.createElement('div');
      actions.className = 'fitness-nav';
      actions.append(button('Start', () => {
        run = { routine, index: 0 };
        openMovement(routine.items[0]);
      }), button('Edit', () => {
        editId = routine.id;
        draft = routine.items.slice();
        byId('custom-name').value = routine.name;
        renderDraft();
        byId('custom-name').focus();
      }));
      row.append(title, details, actions);
      return row;
    }));
  }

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
    const elapsed = rideElapsed + (rideStart === undefined ? 0 : Date.now() - rideStart);
    const seconds = Math.max(0, Math.floor(elapsed / 1000));
    byId('ride-time').textContent = durationText(seconds);
    byId('ride-toggle').textContent = rideStart !== undefined ? 'Pause stopwatch' : rideElapsed ? 'Resume stopwatch' : 'Start stopwatch';
    byId('ride-save').disabled = seconds === 0;
    return seconds;
  }

  function resetRide() {
    rideElapsed = 0;
    rideStart = undefined;
    paintRide();
  }

  function openActivity(type = 'walk') {
    byId('activity-form').reset();
    byId('activity-type').value = type;
    byId('activity-date').value = localDay();
    byId('activity-status').textContent = '';
    byId('activity-card').showModal();
  }

  for (const [type, name] of Object.entries(activityTypes)) byId('activity-type').append(option(type, name));
  for (const minutes of [10, 15, 30, 45, 60]) {
    byId('quick-durations').append(button(minutes + ' min', () => { byId('activity-minutes').value = minutes; }));
  }
  byId('quick-activity').onclick = () => openActivity();
  byId('manual-cycling').onclick = () => openActivity('cycling');
  byId('close-activity').onclick = () => byId('activity-card').close();
  byId('activity-form').onsubmit = event => {
    event.preventDefault();
    if (!byId('activity-card').open) return;
    const movement = byId('activity-type').value;
    const day = byId('activity-date').value;
    const minutes = byId('activity-minutes').value;
    const note = byId('activity-note').value.trim();
    if (log(movement, { day, seconds: minutes === '' ? undefined : Math.round(Number(minutes) * 60), note: note || undefined })) {
      if (movement === 'cycling') resetRide();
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
  for (const movement of movements) byId('custom-movement').append(option(movement.id, movement.name + ' · ' + movement.equipment));
  field('area').addEventListener('change', renderExercises);
  field('equipment').addEventListener('change', renderExercises);
  byId('browse-fitness').addEventListener('click', () => {
    refreshData();
    renderExercises();
    renderRoutines();
    renderHistory();
    show('fitness', 'fitness-title');
  });
  for (const tab of document.querySelectorAll('[data-fitness]')) {
    tab.addEventListener('click', () => {
      for (const panel of document.querySelectorAll('[data-fitness]')) {
        panel.setAttribute('aria-pressed', panel === tab);
        byId('fitness-' + panel.dataset.fitness).hidden = panel !== tab;
      }
    });
  }
  byId('custom-add').onclick = () => {
    if (draft.length === 100) return;
    draft.push(byId('custom-movement').value);
    renderDraft();
  };
  byId('custom-clear').onclick = clearDraft;
  byId('routine-form').onsubmit = event => {
    event.preventDefault();
    const name = byId('custom-name').value.trim();
    if (!name || !draft.length) {
      status.textContent = 'Enter a name and add at least one movement.';
      return;
    }
    const routine = { id: editId ?? crypto.randomUUID(), name, items: draft.slice() };
    if (persist(current => ({ ...current, routines: [...current.routines.filter(item => item.id !== routine.id), routine] }), 'Routine saved.')) clearDraft();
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
    if (rideStart !== undefined) paintRide();
  }, 100);
  byId('bodyweight-form').onsubmit = event => {
    event.preventDefault();
    if (log('bodyweight', { kg: Number(byId('bodyweight-value').value) })) event.target.reset();
  };
  byId('ride-toggle').onclick = () => {
    if (rideStart === undefined) rideStart = Date.now();
    else {
      rideElapsed += Date.now() - rideStart;
      rideStart = undefined;
    }
    paintRide();
  };
  byId('ride-save').onclick = () => {
    const seconds = paintRide();
    if (seconds && log('cycling', { seconds: Math.min(86400, seconds) })) resetRide();
  };
  byId('history-filter').onchange = renderHistory;
  byId('history-range').onchange = renderHistory;
  byId('backup-download').onclick = () => {
    refreshData();
    if (!readable) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stretch-app-backup.json';
    link.click();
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
    } catch (error) {
      status.textContent = 'Could not import: ' + error.message;
    } finally {
      input.value = '';
    }
  };
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    refreshData();
    renderToday();
    renderHistory();
    renderRoutines();
  });
  refreshData();
  renderToday();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
  return {
    redrawCharts, renderToday,
    logPreset(id, minutes, seconds) {
      undoId = seconds > 0 && log('preset-' + minutes, { seconds }, id) ? id : undefined;
      byId('undo-preset').hidden = !undoId;
      byId('preset-log-status').textContent = undoId ? 'Logged to Today.' : seconds > 0 ? status.textContent : '';
    },
  };
}
