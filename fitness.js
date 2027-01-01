import { illustration, illustrationPaths, paintIllustration } from './illustrations.js';
import { rotateSuggestion } from './suggestions.js';
import { movements, readBackup, mergeBackup, activityLabels, presetTypes, localDay, localTime, activeWeight, saveWeight, addActivity, makeRoutineShare, importRoutineShare } from './fitness-data.js';
import { createTimer } from './timer.js';
import { drawPose } from './poses.js';
import { exercisePoses } from './exercise-poses.js';
import { drawProgressChart, measurementPoints, timedActivityByDay, calendarPeriod } from './progress-charts.js';
import { holdSteps, sideCue, buildRoutine, routines } from './routines.js';
import { swapGroups } from './exercises.js';
import { t, locale, movementName, movementCue, tagsLabel } from './i18n.js';

const byId = id => document.getElementById(id);
const key = 'stretch-fitness-v1';
const movementById = new Map(movements.map(movement => [movement.id, movement]));
const exerciseCatalog = movements;
const categoryOf = item => item.category ?? item.type ?? 'strength';
const equipmentTags = item => item.equipment.split(/\s*(?:\+|,)\s*/).filter(Boolean);
const tagsOf = item => [...new Set([...(item.tags ?? []), ...item.area.split(/\s*[&,]\s*/),
  ...equipmentTags(item), item.difficulty ?? 'Unspecified',
  item.position === 'seated' ? 'Seated' : item.position === 'standing' || (!item.position && !item.floor && !exercisePoses[item.id]?.[0]?.[1].floor) ? 'Standing' : 'Floor',
  item.mode === 'reps' ? 'Repetitions' : categoryOf(item) === 'aerobics' ? 'Timed movement' : 'Timed hold'])];
const cardioSequence = ['march', 'stepTouch', 'heelKicks', 'shadowBox', 'skaterStep', 'stepJack'];
// QA-017 and QA-019. Synonyms and logging sides do not change exercise IDs or artwork.
const searchAliases = {
  pushup: ['press-up', 'press up', 'pressups', 'pompe', 'pompes'],
  overheadPress: ['shoulder press', 'military press', 'développé épaules', 'développé militaire'],
  barbellPress: ['shoulder press', 'military press', 'développé épaules', 'développé militaire'],
  situp: ['abdominal crunch', 'ab crunch', 'sit up', 'abdominaux', 'flexion abdominale'],
};
const unilateral = new Set(['row', 'bandRow', 'oneCalf', 'carry', 'singleBalance']);
const presetWorkouts = [
  ['morning-mobility', 'Morning mobility', 'Low', ['stretch-anklePumps', 'stretch-headTurn', 'stretch-reach', 'stretch-upwardSalute']],
  ['bodyweight-full', 'Bodyweight full body', 'Moderate', ['squat', 'pushup', 'bridge', 'stretch-frontPlank']],
  ['dumbbell-full', 'Dumbbell full body', 'Moderate', ['goblet', 'row', 'floorPress', 'carry']],
  ['band-strength', 'Band strength', 'Moderate', ['bandRow', 'bandPullApart', 'bandCurl']],
  ['low-impact', 'Low-impact aerobics', 'Low', [...cardioSequence, ...cardioSequence], 45],
  ['standing-movement', 'Standing movement', 'Low', ['march', 'chairStand', 'wallPushup', 'singleBalance', 'stretch-calf']],
  ['mixed-full', 'Mixed full body', 'Moderate', ['stepJack', 'pushup', 'squat', 'stretch-frontPlank', 'stretch-calf']],
  ['gentle-movement', 'Gentle movement', 'Low', ['march', 'stepTouch', 'heelKicks', 'shadowBox', 'march'], 55],
  ['cardio-blast', 'Cardio blast', 'High', ['march', 'highKnees', 'stepJack', 'skaterStep', 'highKnees', 'march'], 45],
  ['full-cardio', 'Full-body cardio', 'Moderate', [...cardioSequence, ...cardioSequence.slice().reverse()], 45],
  ['conditioning', 'Bodyweight conditioning', 'Moderate', Array.from({ length: 4 }, () =>
    ['squat', 'pushup', 'bridge', 'stretch-frontPlank', 'march']).flat(), 40],
  ['mixed-circuit', 'Strength and cardio circuit', 'High', Array.from({ length: 4 }, () =>
    ['highKnees', 'squat', 'stepJack', 'pushup', 'skaterStep']).flat(), 40],
].map(([id, name, intensity, items, seconds]) => ({
  id: 'built-in-' + id, name, intensity, items, builtin: true,
  ...(seconds === undefined ? {} : { plan: items.map(() => ({ seconds })) }),
}));
const isStretch = id => movementById.get(id)?.type === 'stretch';
const routineType = routine => routine.type ?? (routine.items.every(isStretch) ? 'stretch' : 'strength');
const stretchCatalog = Object.fromEntries(movements.filter(movement => isStretch(movement.id))
  .map(({ pose, name, position, cue, side }) => [pose, [name, position, cue, Boolean(side)]]));
const activityName = id => Object.hasOwn(activityLabels, id) ? t(activityLabels[id]) : Object.hasOwn(presetTypes, id) ? t(presetTypes[id]) : id === 'bodyweight' ? t('Body weight') : movementName(movementById.get(id));
const isActivity = entry => Object.hasOwn(activityLabels, entry.movement);
const normalizedName = name => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const activityKey = entry => {
  if (!isActivity(entry)) return entry.movement;
  const name = normalizedName(entry.activityLabel ?? activityLabels[entry.movement]);
  return Object.keys(activityLabels).find(id => normalizedName(activityLabels[id]) === name) ?? 'other:' + name;
};
const entryDay = entry => entry.day ?? localDay(new Date(entry.date));
const durationText = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const dateText = value => new Date(value).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
const displayDay = (day, options = { dateStyle: 'medium' }) => new Date(day + 'T12:00:00').toLocaleDateString(locale, options);
const weightText = kg => kg.toLocaleString(locale, { maximumFractionDigits: 3 }) + ' kg';
const minutesText = seconds => (seconds / 60).toLocaleString(locale, { maximumFractionDigits: 1 }) + ' min';
const entrySeconds = entry => entry.setResults?.[0]?.seconds !== undefined
  ? entry.setResults.reduce((total, set) => total + set.seconds, 0) : entry.seconds;
const entryReps = entry => entry.setResults?.[0]?.reps !== undefined
  ? entry.setResults.reduce((total, set) => total + set.reps, 0) : entry.sets * entry.reps;
const entryWeight = entry => entry.setResults
  ? entry.setResults.reduce((max, set) => set.kg === undefined ? max : Math.max(max ?? 0, set.kg), undefined) : entry.kg;
const setDescription = set => [set.seconds === undefined ? set.reps + ' ' + t('reps') : durationText(set.seconds),
  set.kg === undefined ? '' : weightText(set.kg), set.side === 'Both' ? t('Both sides') : t(set.side)].filter(Boolean).join(' · ');
const resultDescription = entry => entry.setResults
  ? entry.setResults.map((set, index) => t('Set') + ' ' + (index + 1) + ': ' + setDescription(set)).join(' · ')
  : [entry.seconds ? durationText(entry.seconds) : entry.reps
    ? entry.sets + ' ' + t(entry.sets === 1 ? 'set' : 'sets') + ' × ' + entry.reps + ' ' + t('reps') : '',
  entry.side === 'Both' ? t('Both sides') : t(entry.side), entry.kg === undefined ? '' : weightText(entry.kg)].filter(Boolean).join(' · ');
const compareWeights = (a, b) => (b.day + b.time).localeCompare(a.day + a.time) || Date.parse(b.date) - Date.parse(a.date);

function button(label, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = t(label);
  control.addEventListener('click', action);
  return control;
}

function routineIcon(icon, label, action, danger = false) {
  const control = button('', action);
  control.className = 'soft-icon' + (danger ? ' danger' : '');
  control.setAttribute('aria-label', t(label));
  control.title = t(label);
  control.innerHTML = '<svg aria-hidden="true" class="ui-icon"><use href="#i-' + icon.toLowerCase() + '"/></svg>';
  return control;
}

function option(value, label) {
  return new Option(label, value);
}

export function initFitness({ show, unlockAudio, playChime, renderPresets = () => {}, startPreset = () => {}, openStretch = () => {}, getPreferences = () => ({}), applyPreferences = () => {} }) {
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
  // QA-003, QA-006, QA-007, QA-009, QA-018.
  const routineDraftKey = 'move-routine-editor-v1';
  let savedRoutineDraft;
  let editorDirty = false;
  try { savedRoutineDraft = JSON.parse(localStorage.getItem(routineDraftKey) ?? 'null'); } catch { /* Leave invalid local data intact. */ }
  let draft = [];
  function storeRoutineDraft(value) {
    try {
      localStorage.setItem(routineDraftKey, JSON.stringify(value));
      savedRoutineDraft = value;
      editorDirty = false;
      byId('routine-draft-recovery').hidden = !value;
      return true;
    } catch { status.textContent = t('Could not save. Check that browser storage is available and try again.'); return false; }
  }
  function checkpointRoutine() {
    editorDirty = true;
    storeRoutineDraft({ draft, editId, editingPreset, editorType,
      name: byId('custom-name').value, intensity: byId('custom-intensity').value });
  }
  let editId;
  let editingPreset;
  let editorType = 'strength';
  let pickedRoutine;
  let active;
  // QA-001, QA-002, QA-005. Drafts are separate from completed history.
  const workoutDraftKey = 'move-workout-draft-v1';
  let workoutDraft;
  let run;
  let pendingSet = false;

  function recoveryControls() {
    byId('workout-recovery').hidden = !(workoutDraft || freestyle);
  }

  function storeWorkoutDraft(next) {
    try {
      localStorage.setItem(workoutDraftKey, JSON.stringify(next));
      workoutDraft = next;
      recoveryControls();
      return true;
    } catch {
      field('status').textContent = byId('recovery-status').textContent = t('Could not save. Check that browser storage is available and try again.');
      return false;
    }
  }

  function checkpoint(sets = completedSets) {
    if (workoutDraft && (workoutDraft.run?.id !== run?.id
      || (!run && (workoutDraft.movement !== active?.id || workoutDraft.freestyleId !== (freestyleCard ? freestyle?.id : undefined))))) {
      field('status').textContent = t('Resume or finish the existing workout first.');
      return false;
    }
    return storeWorkoutDraft({
      run, movement: active?.id, sets: sets.map(set => ({ ...set })),
      freestyleId: freestyleCard ? freestyle?.id : undefined, freestyleEdit,
      entryId: workoutDraft?.entryId ?? crypto.randomUUID(),
      elapsed: run ? Math.max(0, Math.floor((Date.now() - run.startedAt) / 1000)) : undefined,
    });
  }

  function recoverWorkoutDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem(workoutDraftKey) ?? 'null');
      if (!saved) return;
      if (data.workouts?.some(workout => workout.id === saved.run?.id || workout.id === saved.freestyleId)
        || data.entries.some(entry => entry.id === saved.entryId)) return;
      if (saved.freestyleId && (saved.freestyleId !== freestyle?.id || freestyle.entries.some(entry => entry.id === saved.entryId))) return;
      if (saved.run && (!saved.run.routine?.items?.length || !saved.run.routine.items.every(id => movementById.has(id)))) return;
      if (!saved.run && !movementById.has(saved.movement)) return;
      workoutDraft = saved;
    } catch { byId('recovery-status').textContent = t('Could not recover the unfinished workout.'); }
  }

  function resumeWorkoutDraft() {
    if (!workoutDraft) { if (freestyle) { pickingFreestyle = false; openFitness('freestyle'); } return; }
    const saved = workoutDraft;
    run = saved.run;
    if (run) run.startedAt = Date.now() - (saved.elapsed ?? 0) * 1000;
    freestyleCard = Boolean(saved.freestyleId);
    freestyleEdit = saved.freestyleEdit;
    if (run?.awaiting) { showRoutineSummary(run); return; }
    openMovement(saved.movement ?? run.routine.items[run.index], saved.sets);
    field('status').textContent = t('Workout resumed. Restart any interrupted timer.');
  }

  let completedSets = [];
  let recordedSeconds;
  let recordedSide;
  let rest;
  let restArea;
  let lastRestSecond;
  const freestyleKey = 'move-freestyle-v1';
  let freestyle;
  let freestyleEdit;
  let freestyleCard = false;
  function recoverFreestyle() {
    try {
      const saved = JSON.parse(localStorage.getItem(freestyleKey) ?? 'null');
      if (!saved || data.workouts?.some(workout => workout.id === saved.id)) return;
      freestyle = readBackup({ version: 1, entries: [], routines: [], customExercises: data.customExercises, freestyleDraft: saved }).freestyleDraft;
    } catch { status.textContent = t('Could not recover the unfinished workout.'); }
  }

  function storeFreestyle(next) {
    try {
      localStorage.setItem(freestyleKey, JSON.stringify(next ?? null));
      freestyle = next;
      recoveryControls();
      return true;
    } catch {
      status.textContent = byId('freestyle-status').textContent = t('Could not save. Check that browser storage is available and try again.');
      return false;
    }
  }
  let hold;
  let phases;
  let lastPhase;
  let lastSecond;
  let rideStart;
  let rideElapsed = 0;
  let rideLogId;
  let timedActivity;
  let activityEditId;
  let editingExerciseId;
  let rideFrame;
  const stopwatchKey = 'move-stopwatch-v1';
  try {
    const saved = JSON.parse(localStorage.getItem(stopwatchKey) ?? 'null');
    if (saved && Number.isFinite(saved.elapsed) && saved.elapsed >= 0
      && (saved.started === null || Number.isFinite(saved.started))) {
      rideElapsed = saved.elapsed;
      rideStart = saved.started ?? undefined;
      rideLogId = typeof saved.id === 'string' ? saved.id : undefined;
      byId('ride-name').value = typeof saved.name === 'string' ? saved.name : '';
    }
  } catch { /* An invalid draft should not affect the activity log. */ }
  function saveStopwatch() {
    try { localStorage.setItem(stopwatchKey, JSON.stringify({ elapsed: rideElapsed, started: rideStart ?? null, id: rideLogId, name: byId('ride-name').value })); }
    catch { /* Continue timing in memory if storage is unavailable. */ }
  }
  let undoId;
  let weightEditId;
  let weightReplaceId;
  let fitnessPanel = 'exercises';
  let nextDay;
  const suggestionKey = 'move-routine-rotation-v1';
  let suggestion;
  try { suggestion = JSON.parse(localStorage.getItem(suggestionKey) ?? 'null'); } catch { /* Start a new rotation. */ }

  function stretchPresetsForToday() {
    return routines.map(routine => {
      const preset = data.presets?.[routine.minutes];
      return preset ? { ...buildRoutine({ ...preset, minutes: routine.minutes }, stretchCatalog), edited: true, defaultName: preset.defaultName } : routine;
    });
  }

  function renderSuggestion(day) {
    const presets = stretchPresetsForToday().map(routine => ({
      id: 'preset-' + routine.minutes,
      name: routine.edited && !routine.defaultName ? routine.name : t(routine.name),
      count: routine.sequence.length,
      seconds: routine.steps.reduce((sum, step) => sum + step.seconds, 0),
      movement: 'stretch-' + routine.holds[0]?.pose,
      start: () => startPreset(routine),
    }));
    const guided = [...data.routines, ...presetWorkouts].filter(routine => routine.items.length && routine.items.every(id => movementById.has(id)))
      .map(routine => ({
        id: 'guided:' + routine.id, name: routine.builtin ? t(routine.name) : routine.name, count: routine.items.length,
        seconds: estimatedSeconds(routine), movement: routine.items.find(id => Object.hasOwn(illustrationPaths, id)),
        start: () => startGuided(routine),
      }));
    const candidates = [...presets, ...guided];
    const next = rotateSuggestion(suggestion, candidates.map(routine => routine.id), day);
    if (next !== suggestion) {
      suggestion = next;
      try { localStorage.setItem(suggestionKey, JSON.stringify(next)); } catch { /* Continue in memory. */ }
    }
    const choice = candidates.find(routine => routine.id === suggestion?.current);
    const card = byId('suggested-routine');
    card.classList.toggle('has-art', paintIllustration(byId('suggested-art'), choice?.movement));
    byId('suggested-name').textContent = choice?.name ?? t('No routines available');
    byId('suggested-meta').textContent = choice ? choice.count + ' ' + t(choice.count === 1 ? 'exercise' : 'exercises') + ' · ≈ ' + durationText(choice.seconds) : '';
    byId('suggested-start').hidden = !choice;
    byId('suggested-start').onclick = choice?.start ?? null;
  }

  function refreshData() {
    try {
      const saved = localStorage.getItem(key);
      data = saved ? readBackup(JSON.parse(saved)) : empty();
      movementById.clear();
      for (const movement of [...movements, ...data.customExercises ?? []]) movementById.set(movement.id, movement);
      readable = true;
    } catch {
      readable = false;
      status.textContent = t('The saved activity log could not be opened.');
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
      movementById.clear();
      for (const movement of [...movements, ...data.customExercises ?? []]) movementById.set(movement.id, movement);
      status.textContent = t(message);
      renderToday();
      renderHistory();
      renderWeightHistory();
      renderRoutines();
      return true;
    } catch {
      status.textContent = t('Could not save. Check that browser storage is available and try again.');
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
    const date = showDate ? (entry.day ? [displayDay(entry.day), entry.time].filter(Boolean).join(' · ') : dateText(entry.date)) : '';
    detail.textContent = [date, entry.round ? t('Round') + ' ' + entry.round : '', resultDescription(entry),
      entry.distance === undefined ? '' : entry.distance.toLocaleString(locale) + ' km', entry.note,
      entry.inactive ? t('Duplicate saved for review') : ''].filter(Boolean).join(' · ');
    row.append(title);
    if (detail.textContent) row.append(detail);
    if (entry.presetRounds) {
      const rounds = document.createElement('details');
      const heading = document.createElement('summary');
      heading.textContent = t('Stretch time');
      const list = document.createElement('ol');
      list.append(...entry.presetRounds.map(holds => {
        const part = document.createElement('li');
        part.textContent = holds.map(hold => activityName(hold.movement) + ' · ' + setDescription(hold)).join(' / ') || t('No exercises were logged this time.');
        return part;
      }));
      rounds.append(heading, list);
      row.append(rounds);
    }
    if (isActivity(entry)) {
      const actions = document.createElement('div');
      actions.className = 'fitness-nav';
      actions.append(button('Edit', () => openActivity(undefined, undefined, entry)), button('Delete', () => {
        if (window.confirm(t('Delete this activity?'))) persist(current => ({
          ...current, entries: current.entries.filter(item => item.id !== entry.id)
        }), 'Activity deleted.');
      }));
      row.append(actions);
    }
    return row;
  }

  function durationEntries(entries, includesDay) {
    const workouts = data.workouts ?? [];
    const exerciseIds = new Set(workouts.flatMap(workout => workout.items));
    return [...entries.filter(entry => !exerciseIds.has(entry.id)).map(entry => ({ ...entry, seconds: entrySeconds(entry) })),
      ...workouts.filter(workout => includesDay(entryDay(workout)))];
  }

  function renderToday() {
    const now = new Date();
    const day = localDay(now);
    nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const entries = data.entries.filter(entry => entryDay(entry) === day && !entry.inactive);
    const timed = durationEntries(entries, date => date === day).filter(entry => Number.isFinite(entry.seconds));
    const total = timed.reduce((sum, entry) => sum + entry.seconds, 0);
    byId('home-title').textContent = displayDay(day, { weekday: 'long', month: 'long', day: 'numeric' });
    const latest = data.entries.filter(entry => entry.movement === 'bodyweight' && !entry.inactive).sort(compareWeights)[0];
    byId('today-weight').textContent = latest ? weightText(latest.kg) : '—';
    const target = data.goalMinutes ?? 30;
    const meter = byId('today-goal-meter');
    meter.hidden = !target;
    byId('daily-goal').hidden = !target;
    const remaining = Math.max(0, Math.ceil(target - total / 60));
    byId('active-left').textContent = remaining ? remaining + ' ' + t('active min left') : t('Daily goal reached');
    byId('active-target').textContent = minutesText(total).replace(/ min$/, '') + ' / ' + target + ' min';
    byId('today-minutes').textContent = timed.length ? minutesText(total) : '—';
    if (target) {
      meter.max = target;
      meter.value = Math.min(total / 60, target);
      meter.setAttribute('aria-valuetext', minutesText(total) + t(' of ') + target + t(' minutes'));
    }
    const steps = data.steps[day];
    byId('today-steps').textContent = steps === undefined ? '—' : steps.toLocaleString(locale);
    renderSuggestion(day);
  }

  function renderExercises() {
    const equipment = field('equipment').value;
    const area = field('area').value;
    const catalog = [...exerciseCatalog, ...(data.customExercises ?? []).filter(item => !item.archived)];
    const type = field('type').value;
    const measurement = field('measurement').value;
    const difficulty = field('difficulty').value;
    const areaTags = item => item.area.split(/\s*[&,]\s*/).filter(Boolean);
    const weighted = item => item.weighted ?? item.equipment.startsWith('Dumbbells');
    const refreshFilter = (control, values, selected) => {
      control.replaceChildren(option('', t('All')), ...[...new Set(values)].sort().map(value => option(value, tagsLabel(value))));
      control.value = selected;
    };
    refreshFilter(field('equipment'), catalog.flatMap(equipmentTags), equipment);
    refreshFilter(field('area'), catalog.flatMap(areaTags), area);
    const tag = field('tag').value;
    const secondTag = field('second-tag').value;
    const search = field('search').value.trim().toLocaleLowerCase();
    const tags = catalog.flatMap(tagsOf);
    refreshFilter(field('tag'), tags, tag);
    refreshFilter(field('second-tag'), tags, secondTag);
    const matching = catalog.filter(item => (!equipment || equipmentTags(item).includes(equipment)) && (!area || areaTags(item).includes(area))
      && (!type || type === categoryOf(item))
      && (!tag || tagsOf(item).includes(tag)) && (!secondTag || tagsOf(item).includes(secondTag))
      && (!field('favourites').checked || data.favourites?.includes(item.id))
      && (!search || [item.name, movementName(item), ...tagsOf(item).map(tagsLabel), ...(searchAliases[item.id] ?? [])].some(value => value.toLocaleLowerCase().includes(search)))
      && (!measurement || (measurement === 'weight' ? weighted(item) : item.mode === measurement))
      && (!difficulty || difficulty === (item.difficulty ?? 'Unspecified')))
      .sort((a, b) => movementName(a).localeCompare(movementName(b), locale));
    field('empty').hidden = matching.length > 0;
    byId('exercise-list').replaceChildren(...matching.map(item => {
      const equipment = item.id.startsWith('custom-') ? item.equipment : tagsLabel(item.equipment);
      const row = button('', () => {
        freestyleCard = Boolean(freestyle && pickingFreestyle);
        freestyleEdit = undefined;
        openMovement(item.id);
      });
      row.className = 'exercise-list-row';
      const picture = illustration(document, item.id);
      if (picture) row.append(picture);
      const label = document.createElement('span');
      label.textContent = movementName(item);
      const details = document.createElement('small');
      details.textContent = equipment;
      row.append(label, details);
      const frame = exercisePoses[item.id]?.[0]?.[1];
      if (!picture && (frame || item.pose) && typeof row.prepend === 'function') {
        const canvas = document.createElement('canvas');
        canvas.width = 424;
        canvas.height = 360;
        canvas.setAttribute('aria-hidden', 'true');
        row.prepend(canvas);
        drawPose(canvas, item.pose, '', frame?.floor ?? item.floor, frame);
      }
      return row;
    }));
  }

  function filteredEntries(panel) {
    const filter = byId(panel + '-filter');
    const choice = filter.value;
    const available = new Map(data.entries.map(row => [activityKey(row), row.activityLabel ?? activityName(row.movement)]));
    if (panel === 'progress') available.set('bodyweight', t('Body weight'));
    filter.replaceChildren(option('', t('All activity')), ...Array.from(available, ([id, label]) => option(id, label)));
    filter.value = available.has(choice) ? choice : '';
    const includesDay = dateRange(panel);
    return data.entries.filter(entry => (panel !== 'progress' || !entry.inactive) && (!filter.value || activityKey(entry) === filter.value)
      && includesDay(entryDay(entry)))
      .sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || Date.parse(b.date) - Date.parse(a.date));
  }

  function dateRange(panel) {
    const days = Number(byId(panel + '-range').value);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days + 1);
    const first = localDay(cutoff);
    return day => !days || day >= first;
  }

  // QA-004. Update history and its containing workout without changing a routine template.
  let historyEntry;
  let historySets;
  let historyTimed;
  const historyEditor = byId('history-edit-card');

  function renderHistoryEditor() {
    byId('history-edit-sets').replaceChildren(...historySets.map((set, index) => {
      const row = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = t('Set') + ' ' + (index + 1);
      row.append(heading);
      for (const [key, label, min, max] of [
        ['reps', 'Repetitions', 1, 1000], ['seconds', 'Seconds', 1, 7200], ['kg', 'Weight (kg)', 0, 1000],
      ]) {
        if (key === 'reps' && historyTimed || key === 'seconds' && !historyTimed
          || key === 'kg' && set.kg === undefined && !(movementById.get(historyEntry.movement)?.weighted
            ?? movementById.get(historyEntry.movement)?.equipment.startsWith('Dumbbells'))) continue;
        const caption = document.createElement('label');
        caption.textContent = t(label);
        const input = document.createElement('input');
        input.type = 'number';
        input.min = min;
        input.max = max;
        input.step = key === 'kg' ? 'any' : '1';
        input.required = key !== 'kg';
        input.value = set[key] ?? '';
        input.addEventListener('input', () => { set[key] = input.value === '' ? undefined : Number(input.value); });
        caption.append(input);
        row.append(caption);
      }
      row.append(routineIcon('Close', 'Remove set', () => {
        if (historySets.length > 1) { historySets.splice(index, 1); renderHistoryEditor(); }
      }, true));
      return row;
    }));
    byId('history-add-set').disabled = historySets.length >= 100;
  }

  function editHistoryEntry(entry) {
    historyEntry = entry;
    historySets = entry.setResults?.map(set => ({ ...set })) ?? (entry.seconds !== undefined
      ? [{ seconds: entry.seconds, kg: entry.kg, side: entry.side }]
      : Array.from({ length: entry.sets }, () => ({ reps: entry.reps, kg: entry.kg })));
    historyTimed = historySets[0]?.seconds !== undefined;
    byId('history-edit-title').textContent = t('Edit recorded exercise') + ' · ' + activityName(entry.movement);
    byId('history-edit-status').textContent = '';
    renderHistoryEditor();
    historyEditor.showModal();
  }

  byId('history-add-set').onclick = () => {
    if (historySets.length >= 100) return;
    historySets.push(historyTimed ? { seconds: '' } : { reps: '' });
    renderHistoryEditor();
  };
  byId('history-edit-close').onclick = () => historyEditor.close();
  byId('history-edit-form').onsubmit = event => {
    event.preventDefault();
    const { id, date, movement, round } = historyEntry;
    if (persist(current => ({ ...current, entries: current.entries.map(entry => entry.id === id
      ? { id, date, movement, round, setResults: historySets } : entry) }), 'Workout saved.')) historyEditor.close();
    else byId('history-edit-status').textContent = status.textContent;
  };

  function removeHistoryEntries(ids, message) {
    const removed = new Set(ids);
    persist(current => ({
      ...current,
      entries: current.entries.filter(entry => !removed.has(entry.id)),
      workouts: (current.workouts ?? []).map(workout => ({ ...workout, items: workout.items.filter(id => !removed.has(id)) }))
        .filter(workout => workout.items.length),
    }), message);
  }

  function exerciseHistoryRow(entry, date) {
    const row = activityRow(entry, date);
    if (!movementById.has(entry.movement)) return row;
    const actions = document.createElement('div');
    actions.className = 'fitness-nav';
    actions.append(routineIcon('Edit', 'Edit recorded exercise', () => editHistoryEntry(entry)),
      routineIcon('Close', 'Delete recorded exercise', () => {
        if (window.confirm(t('Delete this recorded exercise?'))) removeHistoryEntries([entry.id], 'Exercise record deleted.');
      }, true));
    row.append(actions);
    return row;
  }

  let periodOffset = 0;
  function renderHistory() {
    const history = filteredEntries('history');
    const workoutItems = new Set((data.workouts ?? []).flatMap(workout => workout.items));
    const showGroups = !byId('history-filter').value;
    byId('workout-history').replaceChildren(...(showGroups ? (data.workouts ?? []).slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).flatMap(workout => {
      const entries = history.filter(entry => workout.items.includes(entry.id));
      if (!entries.length) return [];
      const group = document.createElement('details');
      const heading = document.createElement('summary');
      heading.textContent = (workout.name ?? t('Freestyle workout')) + ' · ' + dateText(workout.date) + ' · ' + durationText(workout.seconds);
      const list = document.createElement('ul');
      list.className = 'fitness-list';
      const indexed = new Map(entries.map(entry => [entry.id, entry]));
      list.append(...workout.items.filter(id => indexed.has(id)).map(id => exerciseHistoryRow(indexed.get(id), false)));
      group.append(heading, list, routineIcon('Close', 'Delete workout', () => {
        if (window.confirm(t('Delete this completed workout?'))) removeHistoryEntries(workout.items, 'Workout deleted.');
      }, true), button('Create routine from workout', () => createWorkoutRoutine(
        workout.items.map(id => data.entries.find(entry => entry.id === id)))));
      return [group];
    }) : []));
    byId('history-list').replaceChildren(...history.filter(entry => !showGroups || !workoutItems.has(entry.id)).map(entry => exerciseHistoryRow(entry, true)));
    const cardio = data.entries.filter(isActivity)
      .sort((a, b) => entryDay(b).localeCompare(entryDay(a)) || Date.parse(b.date) - Date.parse(a.date));
    byId('cardio-log').replaceChildren(...cardio.map(entry => activityRow(entry, true)));
    byId('cardio-empty').hidden = Boolean(cardio.length);
    const entries = filteredEntries('progress');
    const choice = byId('progress-filter').value;
    progress.replaceChildren();
    charts.length = 0;
    const metric = byId('progress-metric');
    const chosenMetric = metric.value;
    byId('progress-period-controls').hidden = Boolean(choice);
    byId('progress-range-label').hidden = !choice;
    byId('progress-metric-label').hidden = true;
    byId('progress-best').hidden = true;
    if (!choice) {
      const period = byId('progress-period').value || 'day';
      const { start, end } = calendarPeriod(new Date(), period, periodOffset);
      const includesDay = day => day >= localDay(start) && day < localDay(end);
      const points = timedActivityByDay(durationEntries(data.entries.filter(entry => !entry.inactive && includesDay(entryDay(entry))), includesDay));
      const total = points.reduce((sum, point) => sum + point.value, 0);
      const last = new Date(end);
      last.setDate(last.getDate() - 1);
      const label = displayDay(localDay(start)) + (period === 'day' ? '' : ' – ' + displayDay(localDay(last)));
      byId('progress-period-label').textContent = label + ' · ' + minutesText(total * 60);
      byId('progress-next').disabled = periodOffset >= 0;
      renderProgress('Timed activity', points, 'min', { daily: true });
      if (!points.length) progress.textContent = t('No activity logged in this period.');
    } else {
      const isWeight = choice === 'bodyweight';
      const weightLabel = isWeight ? 'Body weight' : movementById.get(choice)?.equipment.startsWith('Dumbbells') ? 'Weight per dumbbell' : 'Weight';
      const groupedIds = new Map((data.workouts ?? []).flatMap(workout => workout.items.map(id => [id, workout])));
      const sessionCounts = new Map();
      for (const entry of entries) {
        const workout = groupedIds.get(entry.id);
        const id = workout?.id ?? entry.id;
        const summary = sessionCounts.get(id) ?? { date: workout?.date ?? entry.date };
        const reps = entryReps(entry);
        const sets = entry.setResults?.length ?? entry.sets;
        if (Number.isFinite(reps)) summary.reps = (summary.reps ?? 0) + reps;
        if (Number.isFinite(sets)) summary.sets = (summary.sets ?? 0) + sets;
        sessionCounts.set(id, summary);
      }
      const sessions = [...sessionCounts.values()];
      const metrics = [
        [weightLabel, entryWeight, 'kg', { trend: true, zoom: isWeight }],
        ['Total reps per session', entry => entry.reps, 'reps', {}, sessions],
        ['Best reps per set', entry => entry.setResults?.[0]?.reps !== undefined ? Math.max(...entry.setResults.map(set => set.reps)) : entry.reps, 'reps'],
        ['Completed sets per session', entry => entry.sets, 'sets', {}, sessions],
        ['Time per entry', entry => entrySeconds(entry) / 60, 'min'],
        [choice === 'cycling' ? 'Distance per ride' : choice === 'walk' ? 'Distance per walk' : 'Distance per entry', entry => entry.distance, 'km'],
      ].map(([label, measure, unit, options, source = entries]) => ({ label, points: measurementPoints(source, measure), unit, options }))
        .filter(item => item.points.length);
      metric.replaceChildren(...metrics.map(item => option(item.label, t(item.label))));
      const selected = metrics.find(item => item.label === chosenMetric) ?? metrics[0];
      if (selected) {
        metric.value = selected.label;
        byId('progress-metric-label').hidden = metrics.length < 2;
        renderProgress(selected.label, selected.points, selected.unit, selected.options);
        if (!isWeight && movementById.has(choice)) {
          const best = Math.max(...selected.points.map(point => point.value));
          const weightedReps = selected.unit === 'reps' && metrics.some(item => item.unit === 'kg');
          byId('progress-best').hidden = false;
          byId('progress-best').textContent = weightedReps ? t('Repetitions may be recorded at different weights.')
            : t('Best in this range') + ' · ' + best.toLocaleString(locale, { maximumFractionDigits: 2 }) + ' ' + t(selected.unit);
        }
      } else progress.textContent = t('No entries in this date range.');
    }
    const summary = new Map();
    for (const entry of entries.filter(isActivity)) {
      const key = activityKey(entry);
      const item = summary.get(key) ?? { name: entry.activityLabel ?? activityName(entry.movement), count: 0, seconds: 0 };
      item.count++;
      item.seconds += entry.seconds ?? 0;
      summary.set(key, item);
    }
    if (summary.size) {
      const heading = document.createElement('h3');
      heading.textContent = t('Activity frequency and duration');
      const list = document.createElement('ul');
      for (const item of [...summary.values()].sort((a, b) => a.name.localeCompare(b.name, locale))) {
        const row = document.createElement('li');
        row.textContent = item.name + ' · ' + item.count + ' ' + t(item.count === 1 ? 'entry' : 'entries')
          + ' · ' + minutesText(item.seconds);
        list.append(row);
      }
      progress.append(heading, list);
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
    byId('weight-title').textContent = t(selected ? 'Edit weight' : 'Log weight');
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
      byId('today-status').textContent = t('Weight saved.');
    } else if (conflict) {
      weightReplaceId = conflict.id;
      byId('weight-conflict').textContent = displayDay(conflict.day) + t(' already has ')
        + weightText(conflict.kg) + t(' at ') + conflict.time + '. '
        + t(weightEditId ? 'You can keep that entry for review and make this one active.' : 'You can update that entry.');
      byId('weight-resolve').textContent = t(weightEditId ? 'Make this entry active' : 'Update existing entry');
      byId('weight-resolve').hidden = false;
    } else {
      byId('weight-conflict').textContent = status.textContent;
    }
  }

  function renderWeightHistory() {
    const entries = data.entries.filter(entry => entry.movement === 'bodyweight').sort(compareWeights);
    const conflicts = entries.filter(entry => entry.inactive).length;
    const hasToday = Boolean(activeWeight(entries, localDay()));
    byId('history-weight').textContent = t(hasToday ? "Edit today's weight" : 'Log weight');
    byId('weight-other-date').hidden = !hasToday;
    byId('weight-table-wrap').hidden = !entries.length;
    byId('weight-review').textContent = t(!entries.length ? 'No weigh-ins yet.' : conflicts
      ? 'Duplicate entries are kept for review. Edit one to move it to another date or make it active.' : '');
    byId('weight-history').replaceChildren(...entries.map(entry => {
      const row = document.createElement('tr');
      for (const value of [displayDay(entry.day), entry.time, weightText(entry.kg) + (entry.inactive ? ' · ' + t('Review') : '')]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      const actions = document.createElement('td');
      const description = weightText(entry.kg) + t(' on ') + displayDay(entry.day) + t(' at ') + entry.time;
      const edit = button('Edit', () => openWeight(entry));
      edit.setAttribute('aria-label', t('Edit') + ' ' + description);
      const remove = button('Delete', () => {
        if (window.confirm(t('Delete the weight entry of ') + description + '?')) {
          persist(current => ({ ...current, entries: current.entries.filter(item => item.id !== entry.id) }), 'Weight deleted.');
        }
      });
      remove.setAttribute('aria-label', t('Delete') + ' ' + description);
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
    title.textContent = t(metric) + ' (' + t(unit) + ')';
    const latest = points.at(-1);
    const summary = document.createElement('p');
    const valueText = value => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + ' ' + t(unit);
    summary.textContent = t('Latest') + ' · ' + valueText(latest.value) + ' · ' + new Date(latest.time).toLocaleDateString(locale)
      + (options.zoom ? ' · ' + t('Weight axis zoomed to your measurements') : '');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const details = document.createElement('details');
    const label = document.createElement('summary');
    label.textContent = t('Chart data') + ' (' + points.length + ')';
    const list = document.createElement('ol');
    for (const { time, value } of points) {
      const row = document.createElement('li');
      row.textContent = (options.daily ? new Date(time).toLocaleDateString(locale) : dateText(time)) + ' · ' + valueText(value);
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
      row.textContent = movementName(movementById.get(item.id));
      if (editingPreset || movementById.get(item.id).mode === 'seconds') {
        const label = document.createElement('label');
        label.textContent = t(movementById.get(item.id).side ? 'Seconds per side' : 'Seconds');
        const duration = document.createElement('input');
        duration.type = 'number';
        duration.min = 1;
        duration.max = editingPreset ? 300 : 3600;
        duration.required = true;
        duration.value = item.seconds ?? 30;
        duration.addEventListener('input', () => { item.seconds = Number(duration.value); });
        label.append(duration);
        row.append(label);
        if (!editingPreset && movementById.get(item.id).side) {
          const sides = document.createElement('label');
          sides.textContent = t('Sides');
          const select = document.createElement('select');
          select.append(option('Both', t('Both sides')), option('Left', t('Left only')), option('Right', t('Right only')));
          select.value = item.side ?? 'Both';
          select.addEventListener('change', () => { item.side = select.value; });
          sides.append(select);
          row.append(sides);
        }
      }
      if (!editingPreset) {
        const label = document.createElement('label');
        label.textContent = t('Planned sets');
        const sets = document.createElement('input');
        sets.type = 'number';
        sets.min = 1;
        sets.max = 100;
        sets.required = true;
        sets.value = item.sets ?? 1;
        sets.addEventListener('input', () => { item.sets = Number(sets.value); });
        label.append(sets);
        row.append(label);
      }
      if (!editingPreset && movementById.get(item.id).mode === 'reps') {
        const repsLabel = document.createElement('label');
        repsLabel.textContent = t('Planned repetitions');
        const reps = document.createElement('input');
        reps.type = 'number';
        reps.min = 1;
        reps.max = 1000;
        reps.value = item.reps ?? '';
        reps.addEventListener('input', () => { item.reps = reps.value === '' ? undefined : Number(reps.value); });
        repsLabel.append(reps);
        row.append(repsLabel);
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
      actions.append(up, down, button('Remove', () => { draft.splice(index, 1); renderDraft(); checkpointRoutine(); }));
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

  function renderMovementChoices() {
    const query = byId('custom-search').value.trim().toLocaleLowerCase();
    const available = editingPreset ? movements : [...movementById.values()];
    const matching = available.filter(item => !item.archived && (!editingPreset || isStretch(item.id))
      && [item.name, movementName(item), item.area, tagsLabel(item.area ?? ''), item.equipment, tagsLabel(item.equipment)].some(value => value?.toLocaleLowerCase().includes(query)))
      .sort((a, b) => movementName(a).localeCompare(movementName(b), locale));
    const select = byId('custom-movement');
    select.replaceChildren(...matching.map(item => option(item.id, movementName(item))));
    select.value = matching[0]?.id ?? '';
    byId('custom-add').disabled = !matching.length;
  }

  function prepareEditor(type, preset) {
    editorType = type;
    editingPreset = preset;
    clearDraft();
    byId('custom-intensity-label').hidden = Boolean(preset);
    byId('routine-editor-title').textContent = t(preset ? 'Edit stretch preset' : 'Build a routine');
    byId('custom-clear').textContent = t('Clear exercises');
    byId('editor-saved-title').hidden = Boolean(preset);
    byId('custom-list').hidden = Boolean(preset);
    byId('custom-search').value = '';
    renderMovementChoices();
    if (preset) {
      byId('custom-name').value = preset.edited && !preset.defaultName ? preset.name : t(preset.name);
      draft = preset.sequence.map(item => {
        const [pose, seconds = 30] = Array.isArray(item) ? item : [item];
        return { id: 'stretch-' + pose, seconds };
      });
      renderDraft();
    }
  }

  const estimatedSeconds = routine => routine.items.reduce((seconds, id, index) => {
    const item = movementById.get(id);
    const plan = routine.plan?.[index];
    return seconds + (item.mode === 'seconds'
      ? (plan?.sets ?? 1) * holdSteps(plan?.seconds ?? 30, item.side ? plan?.side ?? 'Both' : '', true).reduce((sum, step) => sum + step.seconds, 0)
      : (plan?.sets ?? 1) * ((plan?.reps ?? 10) * 3 + 15));
  }, 0);

  function renderRoutines() {
    function routineRow(routine, withActions = false) {
      const row = button('', () => previewRoutine(routine));
      row.className = 'preset';
      const title = document.createElement('strong');
      title.textContent = routine.builtin ? t(routine.name) : routine.name;
      const duration = document.createElement('span');
      const categories = [...new Set(routine.items.map(id => categoryOf(movementById.get(id))))];
      const category = categories.length > 1 ? 'Mixed' : categories[0];
      duration.className = 'routine-meta';
      duration.textContent = ['≈ ' + durationText(estimatedSeconds(routine)),
        routine.items.length + ' ' + t(routine.items.length === 1 ? 'exercise' : 'exercises'),
        t(category[0].toUpperCase() + category.slice(1)), !withActions && routine.intensity ? t(routine.intensity) : ''].filter(Boolean).join(' · ');
      const arrow = document.createElement('span');
      arrow.textContent = t('→');
      arrow.setAttribute('aria-hidden', 'true');
      row.append(title, duration, arrow);
      const picture = illustration(document, routine.items.find(id => Object.hasOwn(illustrationPaths, id)));
      if (picture) row.append(picture);
      if (!withActions) return row;
      const card = document.createElement('div');
      card.className = 'soft-routine';
      const controls = document.createElement('div');
      controls.className = 'routine-card-actions';
      if (routine.intensity) {
        const intensity = document.createElement('span');
        intensity.className = 'intensity intensity-' + routine.intensity.toLowerCase();
        intensity.textContent = t(routine.intensity);
        controls.append(intensity);
      }
      controls.append(routineIcon('Play', 'Start', () => startGuided(routine)),
        routineIcon('Edit', 'Edit routine', () => editGuided(routine)));
      if (!routine.builtin) controls.append(routineIcon('Close', 'Delete routine', () => deleteGuided(routine), true));
      card.append(row, controls);
      return card;
    }
    const matching = type => data.routines.filter(routine => routineType(routine) === type).map(routine => routineRow(routine));
    byId('custom-list').replaceChildren(...data.routines.map(routine => routineRow(routine)));
    byId('stretch-routines').replaceChildren(...matching('stretch'));
    byId('strength-routines').replaceChildren(...matching('strength'));
    byId('strength-empty').hidden = data.routines.some(routine => routineType(routine) === 'strength');
    const candidates = [...presetWorkouts, ...data.routines];
    const category = byId('routine-category').value;
    const equipment = byId('routine-equipment').value;
    const max = Number(byId('routine-duration').value) * 60;
    const difficulty = byId('routine-difficulty').value;
    const search = byId('routine-search').value.trim().toLocaleLowerCase();
    const equipmentOptions = new Set([...candidates.flatMap(routine => routine.items.flatMap(id => equipmentTags(movementById.get(id)))), 'Bodyweight']);
    byId('routine-equipment').replaceChildren(option('', t('All')), ...[...equipmentOptions].sort().map(item => option(item, t(item))));
    byId('routine-equipment').value = equipment;
    const matchingUnified = candidates.filter(routine => {
      const items = routine.items.map(id => movementById.get(id));
      const categories = new Set(items.map(categoryOf));
      const levels = ['Beginner', 'Intermediate', 'Advanced'];
      const level = Math.max(...items.map(item => levels.indexOf(item.difficulty)));
      return (!category || (category === 'custom' ? !routine.builtin : category === 'mixed' ? categories.size > 1 : categories.has(category)))
        && (!equipment || items.some(item => equipmentTags(item).includes(equipment)))
        && (!difficulty || levels[level] === difficulty)
        && (!max || estimatedSeconds(routine) <= max)
        && (!search || (routine.builtin ? t(routine.name) : routine.name).toLocaleLowerCase().includes(search));
    });
    const personal = matchingUnified.filter(routine => !routine.builtin);
    byId('my-routines-title').hidden = !personal.length;
    byId('my-routines').replaceChildren(...personal.map(routine => routineRow(routine, true)));
    byId('unified-routines').replaceChildren(...matchingUnified.filter(routine => routine.builtin).map(routine => routineRow(routine, true)));
    const stretchPresets = stretchPresetsForToday().filter(routine => (!category || category === 'stretch') && (!equipment || equipment === 'Bodyweight')
      && (!difficulty || difficulty === 'Beginner') && (!max || routine.steps.reduce((total, step, index) => total + (index === 0 && step.kind === 'change' ? 0 : step.seconds), 0) <= max)
      && (!search || (routine.edited && !routine.defaultName ? routine.name : t(routine.name)).toLocaleLowerCase().includes(search)));
    byId('preloaded-routines-title').hidden = !stretchPresets.length && !matchingUnified.some(routine => routine.builtin);
    renderPresets(stretchPresets);
    byId('routine-empty').hidden = Boolean(stretchPresets.length || matchingUnified.length);
    byId('routine-draft-recovery').hidden = !savedRoutineDraft;
  }

  function previewRoutine(routine) {
    pickedRoutine = routine;
    openFitness('routine', routine.builtin ? t(routine.name) : routine.name, () => {
      const saved = routine.builtin ? routine : data.routines.find(item => item.id === routine.id);
      if (saved) previewRoutine(saved);
      else openStretch();
    }, 'routine-' + routine.id);
    byId('delete-routine').hidden = Boolean(routine.builtin);
    byId('saved-routine-duration-note').textContent = t('Estimated duration') + ': ' + durationText(estimatedSeconds(routine)) + ' · '
      + [...new Set(routine.items.flatMap(id => equipmentTags(movementById.get(id))))].map(tagsLabel).join(', ');
    byId('saved-routine-items').replaceChildren(...routine.items.map((id, index) => {
      const item = document.createElement('li');
      const movement = movementById.get(id);
      const plan = routine.plan?.[index];
      const detail = movement.mode === 'seconds'
        ? ((plan?.sets ?? 1) > 1 ? plan.sets + ' ' + t('sets') + ' × ' : '') + (plan?.seconds ?? 30) + ' ' + t(movement.side ? 'sec per side' : 'sec')
        : plan?.reps ? (plan.sets ?? 1) + ' × ' + plan.reps + ' ' + t('reps')
          : (plan?.sets ?? 1) + ' ' + t((plan?.sets ?? 1) === 1 ? 'set' : 'sets');
      const side = movement.side ? (plan?.side === 'Left' ? t('Left only') : plan?.side === 'Right' ? t('Right only') : t('Both sides')) : '';
      item.textContent = movementName(movement) + ' | ' + [detail, side].filter(Boolean).join(' · ');
      const picture = illustration(document, id);
      if (picture) { item.className = 'preview-move'; item.append(picture); }
      return item;
    }));
    byId('saved-routine-duration-note').hidden = false;
  }

  function exportRoutine(routine) {
    refreshData();
    try {
      const file = makeRoutineShare(routine, data.customExercises ?? []);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'move-routine.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { status.textContent = t(error.message); }
  }
  byId('share-routine').onclick = () => exportRoutine(pickedRoutine);
  for (const id of ['stretch-import', 'strength-import']) byId(id).onclick = () => byId('routine-import-file').click();
  byId('routine-import-file').onchange = async event => {
    const input = event.target;
    try {
      if (!input.files[0]) return;
      byId('routine-import-status').textContent = '';
      const file = JSON.parse(await input.files[0].text());
      refreshData();
      const used = new Set([...data.routines.map(item => item.id), ...(data.customExercises ?? []).map(item => item.id)]);
      const freshId = () => {
        let id;
        do { id = crypto.randomUUID(); } while (used.has(id) || used.has('custom-' + id));
        used.add(id);
        used.add('custom-' + id);
        return id;
      };
      const { routine, exercises } = importRoutineShare(file, freshId);
      if (persist(current => ({ ...current, routines: [...current.routines, routine],
        customExercises: [...(current.customExercises ?? []), ...exercises] }), 'Routine imported.')) previewRoutine(routine);
      else { byId('routine-import-status').textContent = status.textContent; show('home', 'home-title'); }
    } catch (error) {
      status.textContent = t('Could not import routine: ') + t(error.message);
      byId('routine-import-status').textContent = status.textContent;
      show('home', 'home-title');
    } finally { input.value = ''; }
  };
  function startGuided(routine) {
    if (workoutDraft || freestyle) { resumeWorkoutDraft(); return; }
    run = { id: crypto.randomUUID(), routine, index: 0, round: 1, skipped: 0, startedAt: Date.now(), logged: [] };
    openMovement(routine.items[0]);
    checkpoint();
  }
  byId('saved-routine-start').onclick = () => startGuided(pickedRoutine);
  function editGuided(routine, duplicate = false) {
    prepareEditor(routineType(routine));
    editId = routine.builtin || duplicate ? undefined : routine.id;
    byId('routine-editor-title').textContent = t(duplicate ? 'Duplicate routine' : editId ? 'Edit routine' : 'Build a routine');
    draft = routine.items.map((id, index) => ({ id, ...routine.plan?.[index] }));
    byId('custom-name').value = routine.builtin ? t(routine.name) : routine.name;
    byId('custom-intensity').value = routine.intensity ?? '';
    openFitness('custom');
    renderDraft();
    byId('custom-name').focus();
  }
  byId('saved-routine-edit').onclick = () => editGuided(pickedRoutine);
  byId('duplicate-routine').onclick = () => editGuided(pickedRoutine, true);
  byId('resume-routine-draft').onclick = () => {
    const saved = savedRoutineDraft;
    if (!saved) return;
    prepareEditor(saved.editorType, saved.editingPreset);
    if (saved.editId && !data.routines.some(routine => routine.id === saved.editId)) {
      status.textContent = t('The original routine was deleted. Duplicate a current routine or discard this draft.');
      openFitness('custom');
      return;
    }
    editId = saved.editId;
    draft = saved.draft.filter(item => movementById.has(item.id));
    byId('custom-name').value = saved.name;
    byId('custom-intensity').value = saved.intensity;
    if (editId) byId('routine-editor-title').textContent = t('Edit routine');
    renderDraft();
    openFitness('custom');
  };
  byId('discard-routine-draft').onclick = () => {
    if (window.confirm(t('Discard this routine draft?'))) storeRoutineDraft(null);
  };
  byId('saved-routine-back').onclick = () => {
    openStretch();
  };
  function deleteGuided(routine) {
    if (!routine || !window.confirm(t('Delete this routine?'))) return;
    if (persist(current => ({ ...current, routines: current.routines.filter(item => item.id !== routine.id) }), 'Routine deleted.')) {
      byId('saved-routine-back').onclick();
      pickedRoutine = undefined;
    }
  }
  byId('delete-routine').onclick = () => deleteGuided(pickedRoutine);

  function openMovement(id, recoveredSets) {
    refreshData();
    active = movementById.get(id);
    hold = undefined;
    phases = undefined;
    lastPhase = undefined;
    lastSecond = undefined;
    stopRest();
    byId('exercise-form').reset();
    recordedSeconds = recordedSide = undefined;
    const timed = active.mode === 'seconds';
    const planned = run?.routine.plan?.[run.index];
    field('seconds').value = planned?.seconds ?? 30;
    field('sets').value = planned?.sets ?? 1;
    field('reps').value = '';
    pendingSet = false;
    field('pending-actions').hidden = true;
    const previous = freestyleCard ? freestyle?.entries[freestyleEdit] : undefined;
    completedSets = previous?.movement === id ? (previous.setResults ?? []).map(set => ({ ...set })) : [];
    if (recoveredSets) completedSets = recoveredSets.map(set => ({ ...set }));
    if (previous?.movement === id) {
      field('sets').value = previous.sets ?? 1;
      field('reps').value = previous.reps ?? '';
      field('seconds').value = previous.side === 'Both' ? previous.seconds / 2 : previous.seconds ?? 30;
      field('weight').value = previous.kg ?? '';
    }
    field('title').textContent = movementName(active);
    field('tags').textContent = tagsOf(active).map(tagsLabel).join(' · ');
    field('tags').hidden = Boolean(run || freestyleCard);
    field('add-routine').hidden = Boolean(run || freestyleCard);
    field('library-back').hidden = Boolean(run || freestyleCard);
    field('favourite').hidden = Boolean(run || freestyleCard);
    field('library-back').onclick = () => card.close();
    const favourite = data.favourites?.includes(id) ?? false;
    field('favourite').textContent = favourite ? '★' : '☆';
    field('favourite').setAttribute('aria-label', t(favourite ? 'Remove from favourites' : 'Add to favourites'));
    field('favourite').setAttribute('aria-pressed', favourite);
    const family = id === 'wallPushup' || ['inclinePushup', 'kneePushup', 'pushup', 'declinePushup'].includes(id)
      ? ['wallPushup', 'inclinePushup', 'kneePushup', 'pushup', 'declinePushup']
      : ['chairStand', 'squat', 'goblet'].includes(id) ? ['chairStand', 'squat', 'goblet'] : [];
    const variantIndex = family.indexOf(id);
    for (const [direction, offset] of [['easier', -1], ['harder', 1]]) {
      const next = family[variantIndex + offset];
      field(direction).hidden = !next || Boolean(run || freestyleCard);
      field(direction).onclick = next ? () => openMovement(next) : null;
    }
    const note = data.setupNotes?.[id] ?? '';
    field('note').value = note;
    field('note-area').open = Boolean(note);
    field('note-remove').hidden = !note;
    field('note-area').hidden = false;
    byId('custom-exercise-actions').hidden = Boolean(run) || !id.startsWith('custom-') || Boolean(active.archived);
    const alternatives = swapGroups.find(group => group.some(([variantId]) => variantId === id));
    field('swap-label').hidden = !alternatives;
    field('swap').replaceChildren(...(alternatives ?? []).map(([variantId, label]) =>
      option(variantId, t(label) + ' · ' + movementName(movementById.get(variantId)))));
    field('swap').value = id;
    const last = data.entries.filter(entry => entry.movement === id).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
    field('last').hidden = !last;
    if (last) {
      field('last').textContent = t('Last logged') + ' · ' + resultDescription(last);
    }
    field('position').textContent = run
      ? t('Round') + ' ' + run.round + ' · ' + t('Exercise') + ' ' + (run.index + 1) + t(' of ') + run.routine.items.length
      : freestyleCard && freestyle ? t('Exercise') + ' ' + ((freestyleEdit ?? freestyle.entries.length) + 1)
      : [t(categoryOf(active)[0].toUpperCase() + categoryOf(active).slice(1)), active.id.startsWith('custom-') ? active.equipment : tagsLabel(active.equipment)].join(' · ');
    field('reps-label').hidden = timed;
    field('sets-label').hidden = timed || Boolean(run || freestyleCard) || categoryOf(active) === 'strength';
    field('reps').required = !timed;
    field('sets').required = !timed;
    field('seconds-label').hidden = !timed;
    field('seconds-caption').textContent = t(active.side ? 'Seconds per side' : 'Seconds');
    field('side-label').hidden = !(active.side || unilateral.has(active.id));
    field('side-caption').textContent = t(!timed && unilateral.has(active.id) ? 'Side for these repetitions' : 'Sides');
    field('side').required = unilateral.has(active.id);
    for (const option of field('side').options ?? []) {
      if (option.value === 'Both') option.hidden = unilateral.has(active.id) && !active.side;
    }
    field('side-phase').hidden = !timed;
    field('side-phase').textContent = '';
    field('side').value = previous?.movement === id ? previous.side ?? (unilateral.has(active.id) && !active.side ? '' : 'Both') : planned?.side ?? (unilateral.has(active.id) && !active.side ? '' : 'Both');
    field('seconds').required = timed;
    field('seconds').disabled = false;
    field('weight-label').hidden = !(active.weighted ?? active.equipment.startsWith('Dumbbells'));
    field('weight-caption').textContent = t(active.equipment.startsWith('Dumbbells') ? 'Weight per dumbbell (kg)' : 'Weight (kg)');
    field('timing').hidden = !timed;
    field('skip').hidden = !run;
    field('previous').hidden = !run || run.index === 0;
    field('close').textContent = t(run ? 'End routine' : 'Close');
    field('save').textContent = t(run ? 'Log & continue' : 'Log exercise');
    field('save').classList.toggle('primary', !timed);
    byId('exercise-rest-panel').hidden = !(run || freestyleCard || categoryOf(active) === 'strength');
    byId('exercise-rest-clock').textContent = '0:00';
    field('set-controls').hidden = !(run || freestyleCard || categoryOf(active) === 'strength');
    field('set-plan').textContent = run ? t('Planned sets') + ': ' + (planned?.sets ?? 1)
      + (planned?.reps ? ' · ' + planned.reps + ' ' + t('reps') : '') : '';
    renderSets();
    field('status').textContent = '';
    paintHold();
    if (!card.open) card.showModal();
    paintMovement();
    if (run && !recoveredSets && categoryOf(active) === 'aerobics') field('timer-toggle').onclick();
  }

  function paintMovement(side = active.side && (field('side').value === 'Right' ? 'Right' : 'Left')) {
    field('cue').textContent = movementCue(active, side, sideCue(active.cue, side));
    const poses = exercisePoses[active.id] ?? (active.pose ? [['Hold position', { floor: active.floor }]] : []);
    const approved = paintIllustration(field('art'), active.id, movementName(active));
    field('diagrams').hidden = approved || !poses.length;
    field('no-illustration').hidden = approved || poses.length > 0 || active.id.startsWith('custom-');
    field('diagrams').classList.toggle('paired', poses.length === 2);
    field('second-frame').hidden = poses.length !== 2;
    poses.forEach(([caption, frame], index) => {
      const position = index + 1;
      field('pose-label-' + position).textContent = t(caption);
      if (!approved) drawPose(field('pose-' + position), active.pose, side, frame.floor, frame.joints ? frame : undefined);
    });
  }

  function showRoutineSummary(completedRun, saved = false) {
    const { skipped, logged, routine, round } = completedRun;
    const count = logged.length;
    const seconds = completedRun.elapsed ?? Math.max(0, Math.floor((Date.now() - completedRun.startedAt) / 1000));
    status.textContent = '';
    byId('routine-summary-name').textContent = routine.builtin ? t(routine.name) : routine.name;
    byId('routine-summary-message').textContent = t(!count ? 'No exercises were logged this time.'
      : saved ? 'Well done! Your exercises have been saved.' : 'Review your workout.');
    byId('routine-summary-time').textContent = durationText(seconds);
    byId('routine-summary-count').textContent = count + ' ' + t(count === 1 ? 'movement logged' : 'movements logged')
      + (skipped ? ' · ' + skipped + ' ' + t('skipped') : '') + (round > 1 ? ' · ' + round + ' ' + t('rounds') : '');
    byId('routine-summary-heading').textContent = t(saved ? 'Exercises logged' : 'Exercises completed');
    byId('routine-summary-heading').hidden = !count;
    byId('routine-summary-items').replaceChildren(...logged.map(entry => activityRow(entry, false)));
    const review = !saved && run === completedRun;
    byId('routine-round-actions').hidden = !review;
    byId('round-rest-panel').hidden = !review;
    byId('round-rest-panel').open = false;
    byId('routine-summary-done').hidden = review;
    openFitness('complete', t(review ? 'Round finished' : skipped ? 'Routine finished' : 'Routine complete'));
  }

  function reviewRound() {
    stopRest();
    hold = undefined;
    run.awaiting = true;
    checkpoint([]);
    card.close();
    showRoutineSummary(run);
  }

  function advance(skipped = false) {
    if (!card.open) return;
    if (!run) { card.close(); return; }
    if (skipped) run.skipped++;
    if (++run.index < run.routine.items.length) {
      openMovement(run.routine.items[run.index]);
      checkpoint([]);
    } else reviewRound();
  }

  byId('routine-repeat').onclick = () => {
    if (!run?.awaiting) return;
    stopRest();
    run.awaiting = false;
    run.round++;
    run.index = 0;
    openMovement(run.routine.items[0]);
    checkpoint([]);
  };
  byId('routine-finish').onclick = () => {
    if (!run?.awaiting) return;
    stopRest();
    const completed = run;
    completed.elapsed = Math.max(0, Math.floor((Date.now() - completed.startedAt) / 1000));
    if (completed.logged.length) {
      const { id, elapsed: seconds, logged, routine } = completed;
      const workout = { id, date: new Date().toISOString(), seconds, items: logged.map(entry => entry.id),
        name: routine.builtin ? t(routine.name) : routine.name };
      if (!persist(current => current.workouts?.some(item => item.id === id) ? current : ({
        ...current, entries: [...current.entries, ...logged], workouts: [...(current.workouts ?? []), workout],
      }), 'Workout saved.')) return;
    }
    run = undefined;
    storeWorkoutDraft(null);
    showRoutineSummary(completed, true);
  };
  byId('routine-summary-done').onclick = () => show('home', 'home-title');

  function stopRest(complete = false) {
    if (!restArea) return;
    byId(restArea + '-active').hidden = true;
    byId(restArea + '-clock').textContent = '0:00';
    byId(restArea + '-status').textContent = complete ? t('Rest complete') : '';
    rest = undefined;
    restArea = undefined;
    if (complete) playChime(true);
  }

  function paintRest() {
    if (!rest) return;
    const seconds = rest.read().seconds;
    if (!seconds) { stopRest(true); return; }
    if (seconds !== lastRestSecond) byId(restArea + '-clock').textContent = durationText(seconds);
    lastRestSecond = seconds;
  }

  function startRest(area, seconds) {
    stopRest();
    unlockAudio();
    if (hold?.read().running) { hold.pause(); paintHold(); }
    restArea = area;
    byId(area + '-status').textContent = '';
    byId(area + '-active').hidden = false;
    rest = createTimer([{ seconds }]);
    lastRestSecond = undefined;
    rest.resume();
    paintRest();
  }

  for (const area of ['exercise-rest', 'round-rest', 'preset-rest']) {
    for (const seconds of area === 'exercise-rest' ? [30, 60] : [15, 30, 60, 90]) {
      const control = byId(area + '-' + seconds);
      if (control) control.onclick = () => startRest(area, seconds + (area === 'exercise-rest' && restArea === area ? rest.read().seconds : 0));
    }
    byId(area + '-cancel').onclick = () => stopRest();
    const extension = area !== 'exercise-rest' && byId(area + '-extend');
    if (extension) extension.onclick = () => { if (restArea === area) startRest(area, rest.read().seconds + 15); };
  }

  function paintHold(tick = false) {
    const state = hold?.read();
    const step = state && phases[state.index];
    const done = Boolean(state && !step);
    const seconds = state?.seconds ?? Number(field('seconds').value);
    if (tick && state) {
      if (phases[lastPhase]?.kind === 'hold' && state.index !== lastPhase) playChime(true);
      else if (phases[lastPhase]?.kind === 'change' && step?.kind === 'hold' && state.index !== lastPhase) playChime();
      else if (step && state.running && seconds >= 1 && seconds <= 3
          && (seconds !== lastSecond || state.index !== lastPhase)) playChime();
    }
    if (step?.side && state.index !== lastPhase) paintMovement(step.side);
    lastPhase = state?.index;
    lastSecond = seconds;
    const phase = t(step?.name ?? (step?.side ? step.side + ' side' : step ? (categoryOf(active) === 'aerobics' ? 'Keep moving' : 'Hold') : ''));
    if (field('side-phase').textContent !== phase) field('side-phase').textContent = phase;
    field('skip').hidden = !run && !(freestyleCard && step?.kind === 'change');
    field('skip').textContent = t(step?.kind === 'change' ? 'Skip preparation' : 'Skip');
    if (done && recordedSeconds === undefined) recordedSeconds = phases.reduce((total, phase) => total + (phase.kind === 'hold' ? phase.seconds : 0), 0);
    field('timer-finish').hidden = !hold || done;
    field('complete-set').disabled = Boolean(hold && !done) || completedSets.length >= 100;
    const countdown = durationText(seconds);
    if (field('clock').textContent !== countdown) field('clock').textContent = countdown;
    field('timer-toggle').textContent = t(done ? 'Start again' : state?.running ? 'Pause' : hold ? 'Resume' : 'Start timer');
    field('seconds').disabled = Boolean(hold && !done);
    field('side').disabled = field('seconds').disabled;
    field('swap').disabled = completedSets.length > 0 || Boolean(hold && !done);
    field('save').disabled = Boolean(hold && !done);
    field('copy-set').disabled = Boolean(hold && !done);
    const readyToRecord = recordedSeconds !== undefined && !field('set-controls').hidden;
    field('timer-toggle').classList.toggle('primary', !readyToRecord);
    field('complete-set').classList.toggle('primary', readyToRecord);
    if (readyToRecord && !hold) field('clock').textContent = durationText(recordedSeconds);
  }

  function paintRide() {
    const elapsed = Math.max(0, rideElapsed + (rideStart === undefined ? 0 : Date.now() - rideStart));
    const seconds = Math.max(0, Math.floor(elapsed / 1000));
    const active = rideStart !== undefined;
    byId('ride-time').textContent = durationText(seconds) + '.' + String(elapsed % 1000).padStart(3, '0');
    const label = t(active ? 'Pause stopwatch' : rideElapsed ? 'Resume stopwatch' : 'Start stopwatch');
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
    rideLogId = undefined;
    byId('ride-name').value = '';
    rideStart = undefined;
    saveStopwatch();
    paintRide();
  }

  function openActivity(name = '', elapsedSeconds, entry) {
    refreshData();
    byId('activity-form').reset();
    activityEditId = entry?.id;
    timedActivity = elapsedSeconds === undefined ? undefined : String(Number((elapsedSeconds / 60).toFixed(4)));
    const timestamp = entry ? new Date(entry.date) : new Date();
    byId('activity-title').textContent = t(entry ? 'Edit activity' : 'Log activity');
    byId('activity-label').value = entry ? entry.activityLabel ?? activityLabels[entry.movement] : name;
    byId('activity-date').value = entry ? entryDay(entry) : localDay(timestamp);
    byId('activity-time').value = entry?.time ?? localTime(timestamp);
    byId('activity-minutes').value = entry ? (entry.seconds === undefined ? '' : String(entry.seconds / 60)) : timedActivity ?? '';
    byId('activity-distance').value = entry?.distance ?? '';
    byId('activity-note').value = entry?.note ?? '';
    updateActivitySuggestions();
    byId('activity-status').textContent = '';
    byId('activity-card').showModal();
  }

  function updateActivitySuggestions() {
    const names = new Map();
    for (const previous of data.entries.filter(isActivity)) {
      const label = previous.activityLabel ?? activityLabels[previous.movement];
      names.set(normalizedName(label), label);
    }
    byId('activity-suggestions').replaceChildren(...Array.from(names.values()).sort((a, b) => a.localeCompare(b, locale)).map(name => option(name, name)));
  }

  for (const minutes of [10, 15, 30, 45, 60]) {
    byId('quick-durations').append(button(minutes + ' min', () => { byId('activity-minutes').value = minutes; }));
  }
  byId('quick-activity').onclick = () => openActivity();
  byId('close-activity').onclick = () => byId('activity-card').close();
  byId('activity-form').onsubmit = event => {
    event.preventDefault();
    if (!byId('activity-card').open) return;
    const day = byId('activity-date').value;
    const time = byId('activity-time').value;
    const timestamp = new Date(day + 'T' + time);
    const minutes = byId('activity-minutes').value;
    const note = byId('activity-note').value;
    const distance = byId('activity-distance').value;
    const activityLabel = byId('activity-label').value;
    if (!activityLabel.trim() || !Number.isFinite(timestamp.getTime())) {
      byId('activity-status').textContent = t('Enter an activity name and valid date and time.');
      return;
    }
    const entry = { id: activityEditId ?? (timedActivity === undefined ? crypto.randomUUID() : rideLogId ?? crypto.randomUUID()), date: timestamp.toISOString(), movement: 'other',
      activityLabel, day, time, seconds: minutes === '' ? undefined : Math.round(Number(minutes) * 60),
      note: note.trim() ? note : undefined, distance: distance !== '' ? Number(distance) : undefined };
    const saved = persist(current => activityEditId
      ? current.entries.some(item => item.id === activityEditId)
        ? { ...current, entries: current.entries.map(item => item.id === activityEditId ? entry : item) } : null
      : addActivity(current, entry), 'Activity saved.');
    if (saved) {
      if (timedActivity !== undefined) resetRide();
      byId('today-status').textContent = t('Activity saved.');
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
      byId('today-status').textContent = t('Steps saved.');
      byId('steps-card').close();
    } else byId('steps-status').textContent = status.textContent;
  };
  byId('undo-preset').onclick = () => {
    if (undoId && persist(current => ({ ...current, entries: current.entries.filter(entry => entry.id !== undoId) }), 'Preset log undone.')) {
      undoId = undefined;
      byId('undo-preset').hidden = true;
      byId('preset-log-status').textContent = t('Log removed.');
    }
  };

  for (const area of new Set(exerciseCatalog.map(item => item.area))) field('area').append(option(area, area));
  prepareEditor('strength');
  for (const filter of ['area', 'equipment', 'type', 'measurement', 'difficulty']) field(filter).addEventListener('change', renderExercises);
  let pickingFreestyle = false;
  const freestyleSeconds = () => Math.max(0, Math.floor((Date.now() - freestyle.startedAt) / 1000));

  function renderFreestyle() {
    if (!freestyle) return;
    byId('freestyle-time').textContent = durationText(freestyleSeconds());
    byId('freestyle-items').replaceChildren(...freestyle.entries.map((entry, index) => {
      const row = activityRow(entry, false);
      row.append(button('Edit', () => { freestyleCard = true; freestyleEdit = index; openMovement(entry.movement); }),
        button('Remove', () => {
          if (storeFreestyle({ ...freestyle, entries: freestyle.entries.filter(item => item.id !== entry.id) })) renderFreestyle();
        }));
      return row;
    }));
    byId('freestyle-save').disabled = byId('freestyle-save-routine').disabled = !freestyle.entries.length;
    byId('freestyle-add').disabled = freestyle.entries.length >= 100;
  }

  function createWorkoutRoutine(entries) {
    prepareEditor('strength');
    const firstRound = entries.filter(entry => !entry.round || entry.round === 1);
    draft = (firstRound.length ? firstRound : entries).slice(0, 100).map(entry => {
      const first = entry.setResults?.[0] ?? entry;
      return { id: entry.movement, sets: entry.setResults?.length ?? entry.sets, reps: first.reps, side: first.side,
        seconds: first.seconds === undefined ? undefined : Math.max(1, Math.floor(first.seconds / (first.side === 'Both' ? 2 : 1))) };
    });
    byId('custom-name').value = t('Freestyle workout');
    openFitness('custom');
    renderDraft();
    byId('custom-name').focus();
  }

  function finishFreestyle(makeRoutine) {
    if (freestyle && workoutDraft?.freestyleId === freestyle.id) { resumeWorkoutDraft(); return; }
    if (!freestyle?.entries.length) return;
    const { id, entries } = freestyle;
    const workout = { id, date: new Date().toISOString(), seconds: freestyleSeconds(), items: entries.map(entry => entry.id) };
    if (!persist(current => current.workouts?.some(item => item.id === id) ? current : ({
      ...current, entries: [...current.entries, ...entries], workouts: [...(current.workouts ?? []), workout],
    }), 'Workout saved.')) return;
    if (!storeFreestyle(null)) freestyle = undefined;
    pickingFreestyle = false;
    if (makeRoutine) createWorkoutRoutine(entries);
    else openFitness('history');
  }

  byId('freestyle-start').onclick = () => {
    if (workoutDraft) { resumeWorkoutDraft(); return; }
    if (!freestyle && !storeFreestyle({ id: crypto.randomUUID(), startedAt: Date.now(), entries: [] })) return;
    openFitness('freestyle');
  };
  byId('freestyle-add').onclick = () => { pickingFreestyle = true; openFitness('exercises'); };
  byId('freestyle-back').onclick = () => openFitness('freestyle');
  byId('freestyle-save').onclick = () => finishFreestyle(false);
  byId('freestyle-save-routine').onclick = () => finishFreestyle(true);
  byId('freestyle-discard').onclick = () => {
    if (window.confirm(t('Discard this unfinished workout?')) && storeFreestyle(null)) openFitness('strength');
  };

  function selectFitnessPanel(panel) {
    fitnessPanel = panel;
    for (const name of ['strength', 'exercises', 'custom', 'routine', 'complete', 'freestyle', 'cardio', 'weight', 'history', 'progress']) byId('fitness-' + name).hidden = name !== panel;
    for (const tab of document.querySelectorAll('[data-fitness]')) tab.setAttribute('aria-pressed', tab.dataset.fitness === panel);
    redrawCharts();
  }
  function openFitness(panel, heading, restore = () => openFitness(panel, heading), route = panel) {
    refreshData();
    renderExercises();
    renderRoutines();
    renderHistory();
    renderWeightHistory();
    selectFitnessPanel(panel);
    if (panel !== 'exercises') pickingFreestyle = false;
    byId('freestyle-back').hidden = !pickingFreestyle;
    byId('freestyle-start').textContent = t(freestyle ? 'Resume freestyle workout' : 'Start freestyle workout');
    if (panel === 'freestyle') renderFreestyle();
    if (panel === 'cardio') updateActivitySuggestions();
    const libraryPanel = ['exercises', 'custom', 'strength', 'routine'].includes(panel);
    byId('fitness-tabs').hidden = panel !== 'exercises';
    byId('fitness-title').textContent = heading ?? (panel === 'routine' ? pickedRoutine?.name : t({ strength: 'Strength', freestyle: 'Freestyle workout', custom: 'Custom routines', complete: 'Routine complete', routine: pickedRoutine?.name, history: 'History', progress: 'Progress', cardio: 'Activities', weight: 'Body weight' }[panel]
      ?? 'Exercise library'));
    show('fitness', 'fitness-title', libraryPanel ? 'library' : panel === 'weight' ? 'history' : ['cardio', 'complete'].includes(panel) ? 'home' : panel, restore, route);
    redrawCharts();
  }
  byId('browse-fitness').addEventListener('click', () => openFitness('strength'));
  byId('strength-library').onclick = () => { pickingFreestyle = false; openFitness('exercises'); };
  byId('strength-custom').onclick = () => { prepareEditor('strength'); openFitness('custom'); };
  byId('editor-back').onclick = () => {
    if (editorDirty && !storeRoutineDraft({ draft, editId, editingPreset, editorType,
      name: byId('custom-name').value, intensity: byId('custom-intensity').value })) return;
    openStretch();
  };
  byId('library-exercises').onclick = () => { pickingFreestyle = false; openFitness('exercises'); };
  byId('home-create').onclick = () => { prepareEditor('strength'); openFitness('custom'); };
  byId('home-freestyle').onclick = () => byId('freestyle-start').onclick();
  for (const filter of ['routine-category', 'routine-equipment', 'routine-duration', 'routine-difficulty']) byId(filter).onchange = renderRoutines;
  byId('routine-search').oninput = renderRoutines;
  field('search').oninput = renderExercises;
  field('tag').onchange = field('second-tag').onchange = field('favourites').onchange = renderExercises;
  field('clear').onclick = () => {
    for (const filter of ['equipment', 'area', 'type', 'measurement', 'difficulty', 'search', 'tag', 'second-tag']) field(filter).value = '';
    field('favourites').checked = false;
    renderExercises();
  };
  field('favourite').onclick = () => {
    const id = active.id;
    if (persist(current => {
      const favourites = current.favourites ?? [];
      return { ...current, favourites: favourites.includes(id) ? favourites.filter(item => item !== id) : [...favourites, id] };
    }, 'Favourites updated.')) {
      const saved = data.favourites.includes(id);
      field('favourite').textContent = saved ? '★' : '☆';
      field('favourite').setAttribute('aria-label', t(saved ? 'Remove from favourites' : 'Add to favourites'));
      field('favourite').setAttribute('aria-pressed', saved);
      renderExercises();
    }
  };
  field('add-routine').onclick = () => {
    const id = active.id;
    if (editingPreset) prepareEditor('strength');
    if (draft.length >= 100) return;
    draft.push({ id });
    card.close();
    openFitness('custom');
    renderDraft();
  };
  byId('quick-movement').onclick = () => openFitness('cardio');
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
  byId('custom-search').oninput = renderMovementChoices;
  byId('custom-add').onclick = () => {
    if (draft.length === 100 || !byId('custom-movement').value) return;
    draft.push({ id: byId('custom-movement').value, seconds: 30 });
    renderDraft();
    checkpointRoutine();
  };
  byId('custom-clear').onclick = () => {
    draft = [];
    renderDraft();
    checkpointRoutine();
  };
  byId('routine-form').addEventListener('input', checkpointRoutine);
  byId('routine-form').addEventListener('change', checkpointRoutine);
  byId('routine-form').onsubmit = event => {
    event.preventDefault();
    const name = byId('custom-name').value;
    if (!name.trim() || !draft.length) {
      status.textContent = t('Enter a name and add at least one movement.');
      return;
    }
    if (editingPreset) {
      const key = editingPreset.minutes;
      const defaultName = (!editingPreset.edited || editingPreset.defaultName) && name === t(editingPreset.name);
      const preset = { name: defaultName ? editingPreset.name : name, ...(defaultName ? { defaultName: true } : {}), sequence: draft.map(item => [movementById.get(item.id).pose, item.seconds]) };
      if (persist(current => ({ ...current, presets: { ...current.presets, [key]: preset } }), 'Preset saved.')) {
        storeRoutineDraft(null);
        prepareEditor('stretch');
        openStretch();
      }
      return;
    }
    const intensity = byId('custom-intensity').value;
    const routine = { ...(intensity ? { intensity } : {}), id: editId ?? crypto.randomUUID(), name, type: editorType, items: draft.map(item => item.id),
      plan: draft.map(item => movementById.get(item.id).mode === 'seconds'
        ? { seconds: item.seconds ?? 30, ...(item.sets > 1 ? { sets: item.sets } : {}), ...(item.side ? { side: item.side } : {}) }
        : { sets: item.sets ?? 1, ...(item.reps === undefined ? {} : { reps: item.reps }) }) };
    if (persist(current => ({ ...current, routines: [...current.routines.filter(item => item.id !== routine.id), routine] }), 'Routine saved.')) {
      storeRoutineDraft(null);
      clearDraft();
      openStretch();
    }
  };
  function readSet() {
    const timed = active.mode === 'seconds';
    const value = Number(field(timed ? 'seconds' : 'reps').value);
    if (!Number.isInteger(value) || value < 1 || value > (timed ? 3600 : 1000)) return undefined;
    const set = timed ? { seconds: value } : { reps: value };
    if (unilateral.has(active.id) && !active.side) {
      const side = field('side').value;
      if (!['Left', 'Right'].includes(side)) return undefined;
      set.side = side;
    }
    if (active.side && timed) {
      set.side = field('side').value;
      if (set.side === 'Both') set.seconds *= 2;
      if (recordedSide) set.side = recordedSide;
    }
    if (timed && recordedSeconds !== undefined) set.seconds = recordedSeconds;
    if (!field('weight-label').hidden && field('weight').value !== '') {
      set.kg = Number(field('weight').value);
      if (!Number.isFinite(set.kg) || set.kg < 0 || set.kg > 1000) return undefined;
    }
    return set;
  }

  function renderSets() {
    field('pending-set-number').textContent = t('Set') + ' ' + (completedSets.length + 1);
    field('completed-sets').replaceChildren(...completedSets.map((set, index) => {
      const row = document.createElement('li');
      row.className = 'set-line';
      const number = document.createElement('span');
      number.textContent = t('Set') + ' ' + (index + 1);
      row.append(number);
      const addNumber = (key, label, min, max, optional = false) => {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = min;
        input.max = max;
        input.step = key === 'kg' ? 'any' : '1';
        input.inputMode = key === 'kg' ? 'decimal' : 'numeric';
        input.required = !optional;
        input.value = set[key] ?? '';
        input.setAttribute('aria-label', number.textContent + ' · ' + t(label));
        input.addEventListener('input', () => {
          if (!input.checkValidity()) return;
          const updated = { ...set };
          if (optional && input.value === '') delete updated[key];
          else updated[key] = Number(input.value);
          const next = completedSets.map((value, position) => position === index ? updated : value);
          if (!checkpoint(next)) { input.value = set[key] ?? ''; return; }
          if (optional && input.value === '') delete set[key];
          else set[key] = Number(input.value);
        });
        row.append(input);
      };
      if (set.seconds === undefined) addNumber('reps', 'Repetitions', 1, 1000);
      else addNumber('seconds', 'Seconds', 1, 7200);
      if (set.side) {
          const label = document.createElement('small');
          label.textContent = t(set.side === 'Both' ? 'Both sides' : set.side + ' side');
          row.append(label);
      }
      if (!field('weight-label').hidden) addNumber('kg', active.equipment.startsWith('Dumbbells') ? 'Weight per dumbbell (kg)' : 'Weight (kg)', 0, 1000, true);
      row.append(routineIcon('Close', 'Remove set', () => {
        if (!checkpoint(completedSets.filter((_, position) => position !== index))) return;
        completedSets.splice(index, 1);
        renderSets();
        paintHold();
      }, true));
      return row;
    }));
    field('copy-set').hidden = !completedSets.length || completedSets.length >= 100;
    field('reps').required = active.mode === 'reps' && !completedSets.length;
    field('save').textContent = t(completedSets.length ? (run ? 'Finish exercise & continue' : 'Finish exercise')
      : active.mode === 'seconds' ? (run ? 'Log duration & continue' : 'Log duration') : run ? 'Log & continue' : 'Log exercise');
  }

  function completeSet() {
    if (field('complete-set').disabled) return false;
    const set = readSet();
    if (!set) { field('status').textContent = t('Enter valid exercise measurements.'); return false; }
    stopRest();
    if (!checkpoint([...completedSets, set])) return false;
    completedSets.push(set);
    pendingSet = false;
    field('pending-actions').hidden = true;
    recordedSeconds = recordedSide = undefined;
    hold = undefined;
    field('status').textContent = t('Set saved');
    renderSets();
    paintHold();
    return true;
  }

  field('complete-set').onclick = completeSet;
  field('copy-set').onclick = () => {
    const last = completedSets.at(-1);
    if (!last) return;
    field('reps').value = last.reps ?? '';
    if (last.seconds !== undefined) field('seconds').value = Math.max(1, Math.floor(last.seconds / (last.side === 'Both' ? 2 : 1)));
    if (last.side) field('side').value = last.side;
    field('weight').value = last.kg ?? '';
    recordedSeconds = recordedSide = undefined;
    hold = undefined;
    paintHold();
    field(active.mode === 'seconds' ? 'timer-toggle' : 'reps').focus();
  };

  function upsertGuided(movement, details) {
    const position = run.logged.findIndex(entry => entry.round === run.round && entry.position === run.index);
    const previous = run.logged[position];
    const entry = { id: previous?.id ?? crypto.randomUUID(), date: previous?.date ?? new Date().toISOString(),
      movement, round: run.round, position: run.index, ...details };
    if (previous) run.logged[position] = entry;
    else run.logged.push(entry);
  }

  byId('exercise-form').addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input[type="number"]')) event.preventDefault();
  });
  for (const name of ['reps', 'weight', 'seconds', 'side']) {
    field(name).addEventListener('input', () => { pendingSet = true; });
  }
  field('record-pending').onclick = () => {
    if (completeSet()) byId('exercise-form').onsubmit({ preventDefault() {} });
  };
  field('discard-pending').onclick = () => {
    pendingSet = false;
    recordedSeconds = undefined;
    field('pending-actions').hidden = true;
    if (completedSets.length) byId('exercise-form').onsubmit({ preventDefault() {} });
    else if (run) advance(true);
  };
  field('previous').onclick = () => {
    if (!run?.index || pendingSet) {
      if (pendingSet) field('status').textContent = t('Record the pending set before going back.');
      return;
    }
    if (completedSets.length) upsertGuided(active.id, { setResults: completedSets.slice() });
    run.index--;
    const previous = run.logged.find(entry => entry.round === run.round && entry.position === run.index);
    const sets = previous?.setResults ?? (previous?.reps ? Array.from({ length: previous.sets }, () =>
      ({ reps: previous.reps, ...(previous.kg === undefined ? {} : { kg: previous.kg }) })) : previous?.seconds ? [
      { seconds: previous.seconds, ...(previous.side ? { side: previous.side } : {}) },
    ] : []);
    openMovement(previous?.movement ?? run.routine.items[run.index], sets);
    checkpoint();
  };

  byId('exercise-form').onsubmit = event => {
    event.preventDefault();
    if (!card.open || field('save').disabled) return;
    if ((completedSets.length && (pendingSet || recordedSeconds !== undefined))) {
      field('pending-actions').hidden = false;
      field('status').textContent = t('Record or discard the pending set before continuing.');
      return;
    }
    const set = completedSets.length ? undefined : readSet();
    if (!completedSets.length && !set) { field('status').textContent = t('Enter valid exercise measurements.'); return; }
    const ownDraft = workoutDraft && (run ? workoutDraft.run?.id === run.id
      : !workoutDraft.run && workoutDraft.movement === active.id && workoutDraft.freestyleId === (freestyleCard ? freestyle?.id : undefined));
    const details = completedSets.length ? { setResults: completedSets.slice() }
      : set.seconds !== undefined ? set : { ...set, sets: Number(field('sets').value) };
    stopRest();
    if (freestyleCard && freestyle) {
      const previous = freestyle.entries[freestyleEdit];
      const entry = { id: previous?.id ?? (ownDraft ? workoutDraft.entryId : crypto.randomUUID()), date: previous?.date ?? new Date().toISOString(), movement: active.id, ...details };
      const entries = freestyle.entries.slice();
      if (previous) entries[freestyleEdit] = entry;
      else entries.push(entry);
      try { readBackup({ version: 1, entries, routines: [], customExercises: data.customExercises }); }
      catch { field('status').textContent = t('Enter valid exercise measurements.'); return; }
      if (!storeFreestyle({ ...freestyle, entries })) {
        field('status').textContent = byId('freestyle-status').textContent;
        return;
      }
      if (ownDraft) storeWorkoutDraft(null);
      card.close();
      openFitness('freestyle');
      return;
    }
    if (run) {
      upsertGuided(active.id, details);
      if (checkpoint([])) advance();
    } else if (log(active.id, details, ownDraft ? workoutDraft.entryId : undefined)) {
      if (ownDraft) storeWorkoutDraft(null);
      advance();
    }
    else field('status').textContent = status.textContent;
  };
  field('skip').onclick = () => {
    const state = hold?.read();
    if (state && phases[state.index]?.kind === 'change') {
      hold.skip();
      paintHold();
    } else if (pendingSet || completedSets.length || recordedSeconds !== undefined) {
      if (pendingSet && !completedSets.length) {
        field('pending-actions').hidden = false;
        field('status').textContent = t('Record or discard the pending set before continuing.');
      } else byId('exercise-form').onsubmit({ preventDefault() {} });
    }
    else advance(true);
  };
  field('close').onclick = () => {
    if (run && (run.logged.length || completedSets.length)) {
      if (!window.confirm(t('End this round and review your completed exercises?'))) return;
      if (completedSets.length) upsertGuided(active.id, { setResults: completedSets.slice() });
      run.skipped += run.routine.items.length - run.index - Number(completedSets.length > 0);
      reviewRound();
    } else {
      if (run && !completedSets.length) storeWorkoutDraft(null);
      card.close();
    }
  };
  card.addEventListener('cancel', event => { if (run || hold?.read().running) event.preventDefault(); });
  card.addEventListener('close', () => {
    if (card.open) return;
    stopRest();
    hold = undefined;
    if (!run?.awaiting) run = undefined;
    freestyleCard = false;
    freestyleEdit = undefined;
  });
  field('seconds').oninput = () => {
    hold = undefined;
    recordedSeconds = recordedSide = undefined;
    paintHold();
  };
  field('swap').onchange = () => { if (!completedSets.length) openMovement(field('swap').value); };
  field('side').onchange = () => { hold = undefined; recordedSeconds = recordedSide = undefined; paintHold(); paintMovement(); };
  field('timer-toggle').onclick = () => {
    if (unilateral.has(active.id) && !field('side').checkValidity()) { field('side').reportValidity(); return; }
    if (!field('seconds').checkValidity() && !field('seconds').disabled) {
      field('seconds').reportValidity();
      return;
    }
    const state = hold?.read();
    if (state?.running) hold.pause();
    else {
      stopRest();
      unlockAudio();
      if (!hold || state.index === phases.length) {
        recordedSeconds = recordedSide = undefined;
        phases = holdSteps(Number(field('seconds').value), active.side || unilateral.has(active.id) ? field('side').value : '', Boolean(run || freestyleCard));
        hold = createTimer(phases);
        lastPhase = undefined;
      }
      hold.resume();
    }
    paintHold();
  };
  field('timer-finish').onclick = () => {
    const state = hold?.read();
    if (!state || !phases[state.index]) return;
    const elapsed = phases.slice(0, state.index).reduce((total, phase) => total + (phase.kind === 'hold' ? phase.seconds : 0), 0);
    const step = phases[state.index];
    recordedSeconds = elapsed + (step.kind === 'hold' ? step.seconds - state.seconds : 0) || undefined;
    if (field('side').value === 'Both' && !phases.slice(0, state.index + 1).some(phase => phase.kind === 'hold' && phase.side === 'Right'
      && (phase !== step || step.seconds > state.seconds))) recordedSide = 'Left';
    hold = undefined;
    paintHold();
    if (recordedSeconds) {
      field('clock').textContent = durationText(recordedSeconds);
      field('status').textContent = t('Timer finished');
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && hold?.read().running) { hold.pause(); paintHold(); }
  });
  window.addEventListener('blur', () => {
    if (hold?.read().running) { hold.pause(); paintHold(); }
  });
  setInterval(() => {
    if (!document.hidden) paintRest();
    if (card.open && hold && lastSecond !== 0 && !document.hidden) paintHold(true);
    if (rideStart !== undefined && rideFrame === undefined) paintRide();
    if (freestyle && fitnessPanel === 'freestyle' && !document.hidden) byId('freestyle-time').textContent = durationText(freestyleSeconds());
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
      rideLogId ??= crypto.randomUUID();
      rideStart = Date.now();
      if (rideFrame === undefined && typeof requestAnimationFrame === 'function') rideFrame = requestAnimationFrame(animateRide);
    }
    else {
      rideElapsed += Date.now() - rideStart;
      rideStart = undefined;
    }
    saveStopwatch();
    paintRide();
  };
  byId('ride-name').oninput = saveStopwatch;
  byId('ride-reset').onclick = resetRide;
  byId('ride-save').onclick = () => {
    const seconds = paintRide();
    if (!seconds) return;
    if (rideStart !== undefined) byId('ride-toggle').onclick();
    openActivity(byId('ride-name').value, Math.min(86400, seconds));
  };
  byId('history-filter').onchange = renderHistory;
  byId('history-range').onchange = renderHistory;
  byId('progress-filter').onchange = renderHistory;
  byId('progress-range').onchange = renderHistory;
  byId('progress-period').onchange = () => { periodOffset = 0; renderHistory(); };
  byId('progress-previous').onclick = () => { periodOffset--; renderHistory(); };
  byId('progress-next').onclick = () => { if (periodOffset < 0) periodOffset++; renderHistory(); };
  byId('progress-metric').onchange = renderHistory;
  function saveSetupNote(id, note) {
    return persist(current => {
      const setupNotes = { ...current.setupNotes };
      if (note.trim()) setupNotes[id] = note;
      else delete setupNotes[id];
      return { ...current, setupNotes };
    }, 'Setup note saved.');
  }

  field('note-remove').onclick = () => { field('note').value = ''; field('note-save').onclick(); };
  field('note-save').onclick = () => {
    if (saveSetupNote(active.id, field('note').value)) {
      field('note-remove').hidden = !field('note').value.trim();
      field('status').textContent = t('Setup note saved.');
    }
  };

  function openCustomExercise(item) {
    editingExerciseId = item?.id;
    byId('custom-exercise-title').textContent = t(item ? 'Edit exercise' : 'Create exercise');
    for (const [name, value] of Object.entries({ name: item?.name ?? '', type: item?.type ?? 'strength',
      area: item?.area ?? '', equipment: item?.equipment ?? '', difficulty: item?.difficulty ?? 'Unspecified', mode: item?.mode ?? 'reps', cue: item?.cue ?? '' })) {
      byId('custom-exercise-' + name).value = value;
    }
    byId('custom-exercise-weighted').checked = Boolean(item?.weighted);
    byId('custom-exercise-type').onchange();
    byId('custom-exercise-status').textContent = '';
    if (card.open) card.close();
    byId('custom-exercise-card').showModal();
  }
  byId('custom-exercise-type').onchange = () => {
    const stretch = byId('custom-exercise-type').value === 'stretch';
    if (stretch) byId('custom-exercise-mode').value = 'seconds';
    byId('custom-exercise-mode').disabled = stretch;
  };
  byId('create-exercise').onclick = () => openCustomExercise();
  byId('edit-exercise').onclick = () => openCustomExercise(active);
  byId('custom-exercise-cancel').onclick = () => byId('custom-exercise-card').close();
  byId('archive-exercise').onclick = () => {
    if (window.confirm(t('Archive this exercise? Past records and routines will keep it.'))) {
      const id = active.id;
      if (persist(current => ({ ...current, customExercises: current.customExercises.map(item =>
        item.id === id ? { ...item, archived: true } : item) }), 'Exercise archived.')) {
        card.close();
        renderExercises();
      }
    }
  };
  byId('custom-exercise-form').onsubmit = event => {
    event.preventDefault();
    const value = name => byId('custom-exercise-' + name).value;
    const item = { id: editingExerciseId ?? 'custom-' + crypto.randomUUID(), name: value('name'),
      type: value('type'), area: value('area').trim() || 'General', equipment: value('equipment').trim() || 'Bodyweight',
      mode: value('type') === 'stretch' ? 'seconds' : value('mode'), difficulty: value('difficulty'), weighted: byId('custom-exercise-weighted').checked, cue: value('cue') };
    if (!item.name.trim()) { byId('custom-exercise-status').textContent = t('Enter a name.'); return; }
    if (persist(current => ({ ...current, customExercises: [...(current.customExercises ?? []).filter(other => other.id !== item.id), item] }),
      'Exercise saved.')) {
      byId('custom-exercise-card').close();
      for (const filter of ['area', 'equipment', 'measurement', 'difficulty']) field(filter).value = '';
      field('type').value = item.type;
      renderExercises();
    } else byId('custom-exercise-status').textContent = status.textContent;
  };

  byId('profile-form').onsubmit = event => {
    event.preventDefault();
    const name = byId('profile-name').value;
    if (persist(current => ({ ...current, profile: { name, setup: true } }), 'Profile saved.')) {
      byId('profile-status').textContent = t('Name saved.');
    }
  };
  byId('backup-download').onclick = () => {
    refreshData();
    if (!readable) {
      byId('backup-status').textContent = status.textContent;
      return;
    }
    const backup = { ...data, preferences: getPreferences(true), ...(freestyle ? { freestyleDraft: freestyle } : {}) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stretch-app-backup.json';
    link.click();
    byId('backup-status').textContent = t('Backup exported.');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  byId('backup-open').onclick = () => byId('backup-upload').click();
  byId('backup-upload').onchange = async event => {
    const input = event.target;
    try {
      const file = input.files[0];
      if (!file) return;
      const { freestyleDraft, ...incoming } = readBackup(JSON.parse(await file.text()));
      const restorePersonalisation = (incoming.profile || incoming.preferences)
        && window.confirm(t('Restore profile and preferences from this backup? Your current profile and preferences will be replaced.'));
      if (persist(current => {
        const { profile, preferences, ...records } = incoming;
        const merged = mergeBackup({ ...current, preferences: getPreferences() }, records);
        if (restorePersonalisation) {
          if (profile) merged.profile = profile;
          merged.preferences = { ...merged.preferences, ...preferences };
          if (incoming.goalMinutes !== undefined) merged.goalMinutes = incoming.goalMinutes;
        }
        return merged;
      },
        'Backup imported. Existing entries and daily step totals were kept.')) {
        applyPreferences(data.preferences);
        byId('language-status').textContent = t('If the language changed, reopen Move to apply it.');
        byId('profile-name').value = data.profile?.name ?? '';
        byId('goal-minutes').value = data.goalMinutes ?? 30;
        if (freestyleDraft && !freestyle && !data.workouts?.some(workout => workout.id === freestyleDraft.id)) {
          if (storeFreestyle(freestyleDraft)) status.textContent += ' ' + t('Unfinished workout restored.');
        }
      }
      byId('backup-status').textContent = status.textContent;
    } catch (error) {
      byId('backup-status').textContent = t('Could not import: ') + t(error.message);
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
  recoverFreestyle();
  recoverWorkoutDraft();
  recoveryControls();
  byId('recover-workout').onclick = resumeWorkoutDraft;
  byId('discard-workout').onclick = () => {
    if (!window.confirm(t('Discard this unfinished workout?'))) return;
    if (storeWorkoutDraft(null)) storeFreestyle(null);
  };
  byId('save-partial').onclick = () => {
    if (!workoutDraft) { finishFreestyle(false); return; }
    const saved = workoutDraft;
    if (saved.run) {
      run = saved.run;
      run.startedAt = Date.now() - (saved.elapsed ?? 0) * 1000;
      if (saved.sets.length) upsertGuided(saved.movement, { setResults: saved.sets });
      run.awaiting = true;
      byId('routine-finish').onclick();
    } else if (saved.freestyleId) {
      const entries = freestyle.entries.slice();
      if (saved.sets.length) {
        const original = entries[saved.freestyleEdit];
        const entry = { id: original?.id ?? saved.entryId, date: original?.date ?? new Date().toISOString(),
          movement: saved.movement, setResults: saved.sets };
        if (original) entries[saved.freestyleEdit] = entry;
        else entries.push(entry);
      }
      if (!storeFreestyle({ ...freestyle, entries }) || !storeWorkoutDraft(null)) return;
      finishFreestyle(false);
    } else if (saved.sets.length && log(saved.movement, { setResults: saved.sets }, saved.entryId)) storeWorkoutDraft(null);
  };
  renderToday();
  renderRoutines();
  if (rideLogId && data.entries.some(entry => entry.id === rideLogId)) resetRide();
  paintRide();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
  return {
    redrawCharts, renderToday,
    hasEntry(id) { return data.entries.some(entry => entry.id === id); },
    refreshRoutineBrowser() { refreshData(); renderRoutines(); },
    openLibrary() { pickingFreestyle = false; openFitness('exercises'); },
    isWorkoutActive() { return Boolean(run || (card.open && (freestyleCard || hold || completedSets.length || rest))); },
    loadOptions() {
      refreshData();
      byId('profile-name').value = data.profile?.name ?? '';
      byId('profile-status').textContent = '';
      byId('goal-minutes').value = data.goalMinutes ?? 30;
      byId('goal-status').textContent = '';
      byId('backup-status').textContent = '';
    },
    canReload() {
      return !run && !freestyle && !card.open && !historyEditor.open && !byId('activity-card').open && !byId('weight-card').open && !byId('steps-card').open
        && !byId('custom-exercise-card').open && !editorDirty && rideStart === undefined && !rideElapsed;
    },
    exportPreset(preset) {
      exportRoutine({ id: 'preset-' + preset.minutes, name: preset.edited && !preset.defaultName ? preset.name : t(preset.name), type: 'stretch',
        items: preset.sequence.map(item => 'stretch-' + (Array.isArray(item) ? item[0] : item)),
        plan: preset.sequence.map(item => ({ seconds: Array.isArray(item) ? item[1] : 30 })) });
    },
    setupNote(id) { return data.setupNotes?.[id] ?? ''; },
    saveSetupNote,
    needsSetup() { return readable && !data.profile?.setup; },
    finishSetup() {
      if (!data.profile?.setup) persist(current => ({ ...current, profile: { name: byId('profile-name').value, setup: true } }), 'Preferences saved.');
    },
    editPreset(preset) {
      prepareEditor('stretch', preset);
      openFitness('custom');
    },
    stopRest,
    logPreset(id, minutes, seconds, routineName, presetRounds) {
      undoId = seconds > 0 && log('preset-' + minutes, { seconds, routineName, presetRounds }, id) ? id : undefined;
      byId('undo-preset').hidden = !undoId;
      byId('preset-log-status').textContent = undoId ? t('Logged to Today.') : seconds > 0 ? status.textContent : '';
      return Boolean(undoId) || !seconds;
    },
  };
}
