import { exercises } from './exercises.js';
import { stretches } from './library.js';

export const activityTypes = { walk: 'Walk', swim: 'Swim', cycling: 'Cycling', kayaking: 'Kayaking', other: 'Other activity' };
export const activityLabels = { ...activityTypes, football: 'Football' };
export const presetTypes = { 'preset-5': 'Wake Up', 'preset-10': 'Full Body · 10 min', 'preset-15': 'Full Body · 15 min' };

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

export function isDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && localDay(new Date(value + 'T12:00:00')) === value;
}

export function localTime(date = new Date()) {
  return [date.getHours(), date.getMinutes()].map(part => String(part).padStart(2, '0')).join(':');
}

export function activeWeight(entries, day) {
  return entries.find(entry => entry.movement === 'bodyweight' && entry.day === day && !entry.inactive);
}

function normalizeWeights(entries, preferred = []) {
  const active = new Set();
  const priority = new Set(preferred);
  const weights = entries.filter(entry => entry.movement === 'bodyweight' && !entry.inactive)
    .sort((a, b) => Number(priority.has(b.id)) - Number(priority.has(a.id))
      || (b.day + b.time).localeCompare(a.day + a.time) || Date.parse(b.date) - Date.parse(a.date));
  const conflicts = new Set();
  for (const weight of weights) {
    if (active.has(weight.day)) conflicts.add(weight);
    else active.add(weight.day);
  }
  return entries.map(entry => conflicts.has(entry) ? { ...entry, inactive: true } : entry);
}

export function saveWeight(data, weight, { editId, replaceId } = {}) {
  if (editId && !data.entries.some(entry => entry.id === editId && entry.movement === 'bodyweight')) {
    throw new Error('This weight entry no longer exists.');
  }
  const existing = activeWeight(data.entries, weight.day);
  if (existing && existing.id !== editId && existing.id !== replaceId) {
    return { conflict: existing };
  }
  const id = editId ?? existing?.id ?? weight.id;
  const entry = { ...weight, id, movement: 'bodyweight' };
  return {
    data: { ...data, entries: [...data.entries.filter(item => item.id !== id).map(item =>
      editId && existing && item.id === existing.id ? { ...item, inactive: true } : item), entry] },
  };
}

export const movements = [
  ...exercises,
  ...stretches.map(stretch => ({
    id: 'stretch-' + stretch.pose, name: stretch.name, mode: 'seconds',
    pose: stretch.pose, side: stretch.side, floor: stretch.position !== 'standing',
    position: stretch.position,
    equipment: 'Bodyweight',
    category: stretch.type === 'Mobility' ? 'mobility' : stretch.type === 'Strength' ? 'strength' : 'stretch',
    tags: stretch.type === 'Yoga pose' ? ['Yoga'] : [],
    type: stretch.type === 'Strength' ? 'strength' : 'stretch',
    difficulty: 'Beginner',
    area: stretch.type === 'Strength' ? (stretch.pose === 'bridgeHold' ? 'Hamstrings & glutes' : 'Core') : stretch.tags.join(', '),
    cue: stretch.cue,
  })),
];
const ids = new Set(movements.map(movement => movement.id));
const stretchPoses = new Set(stretches.filter(stretch => stretch.type !== 'Strength').map(stretch => stretch.pose));
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export function readBackup(value) {
  if (value?.version !== 1 || !Array.isArray(value.entries) || !Array.isArray(value.routines)) {
    throw new Error('Choose a Stretch App backup file.');
  }
  const customExercises = value.customExercises === undefined ? [] : value.customExercises;
  if (!Array.isArray(customExercises) || customExercises.length > 2000
      || !customExercises.every(item => text(item?.id, 80) && item.id.startsWith('custom-')
        && !ids.has(item.id) && text(item.name, 80) && text(item.area, 80)
        && text(item.equipment, 80) && ['reps', 'seconds'].includes(item.mode)
        && ['stretch', 'strength'].includes(item.type) && typeof item.weighted === 'boolean'
        && (item.difficulty === undefined || ['Unspecified', 'Beginner', 'Intermediate', 'Advanced'].includes(item.difficulty))
        && typeof item.cue === 'string' && item.cue.length <= 500
        && (item.archived === undefined || typeof item.archived === 'boolean'))
      || new Set(customExercises.map(item => item.id)).size !== customExercises.length) {
    throw new Error('Invalid custom exercises.');
  }
  const knownIds = new Set([...ids, ...customExercises.map(item => item.id)]);
  const setupNotes = value.setupNotes === undefined ? {} : value.setupNotes;
  if (!setupNotes || typeof setupNotes !== 'object' || Array.isArray(setupNotes)
      || !Object.entries(setupNotes).every(([id, note]) => knownIds.has(id) && text(note, 500))) {
    throw new Error('Invalid exercise setup notes.');
  }
  const entries = value.entries.map(entry => {
    if (!text(entry?.id, 80) || typeof entry.date !== 'string' || !Number.isFinite(Date.parse(entry.date))) {
      throw new Error('The backup contains an invalid activity entry.');
    }
    const { id, date, movement, sets, reps, seconds, kg, day, note, side, time, inactive, distance, routineName, activityLabel, setResults, round, presetRounds } = entry;
    if (Object.hasOwn(activityLabels, movement)
        && (seconds === undefined || number(seconds, 1, 86400))
        && (day === undefined || isDay(day)) && (note === undefined || text(note, 160))
        && (distance === undefined || number(distance, .001, 10000))
        && (time === undefined || (typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))
        && (activityLabel === undefined || (movement === 'other' && text(activityLabel, 80)))) {
      return { id, date, movement, ...(seconds === undefined ? {} : { seconds }),
        ...(day === undefined ? {} : { day }), ...(time === undefined ? {} : { time }), ...(note === undefined ? {} : { note }),
        ...(distance === undefined ? {} : { distance }), ...(activityLabel === undefined ? {} : { activityLabel }) };
    }
    if (Object.hasOwn(presetTypes, movement) && number(seconds, 1, Number.MAX_SAFE_INTEGER)
        && (presetRounds === undefined || (Array.isArray(presetRounds) && presetRounds.length > 0
          && presetRounds.every(holds => Array.isArray(holds) && holds.length <= 200
            && holds.every(hold => hold && knownIds.has(hold.movement) && number(hold.seconds, 1, 3600)
              && (hold.side === undefined || ['Left', 'Right'].includes(hold.side))))
          && presetRounds.flat().reduce((sum, hold) => sum + hold.seconds, 0) === seconds))
        && (routineName === undefined || text(routineName, 80))) {
      return { id, date, movement, seconds, ...(routineName === undefined ? {} : { routineName }),
        ...(presetRounds === undefined ? {} : { presetRounds: presetRounds.map(holds => holds.map(({ movement, seconds, side }) =>
          ({ movement, seconds, ...(side ? { side } : {}) }))) }) };
    }
    if (movement === 'bodyweight' && number(kg, .1, 1000)
        && (day === undefined || isDay(day)) && (time === undefined || (typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))
        && (inactive === undefined || typeof inactive === 'boolean')) {
      const timestamp = new Date(date);
      return { id, date, movement, kg, day: day ?? localDay(timestamp), time: time ?? localTime(timestamp),
        ...(inactive ? { inactive: true } : {}) };
    }
    if (knownIds.has(movement) && (setResults !== undefined || round !== undefined)) {
      if (round !== undefined && (!Number.isSafeInteger(round) || round < 1)) throw new Error('Invalid workout round.');
      if (setResults !== undefined) {
        const timed = Array.isArray(setResults) && setResults[0]?.seconds !== undefined;
        if (!Array.isArray(setResults) || !setResults.length || setResults.length > 100
            || !setResults.every(set => set && (timed
              ? Number.isInteger(set.seconds) && number(set.seconds, 1, 7200) && set.reps === undefined
              : Number.isInteger(set.reps) && number(set.reps, 1, 1000) && set.seconds === undefined)
              && (set.kg === undefined || number(set.kg, 0, 1000))
              && (set.side === undefined || ['Both', 'Left', 'Right'].includes(set.side)))) {
          throw new Error('Invalid exercise set results.');
        }
        return { id, date, movement, ...(round === undefined ? {} : { round }),
          setResults: setResults.map(({ reps, seconds, kg, side }) => ({
            ...(reps === undefined ? { seconds } : { reps }), ...(kg === undefined ? {} : { kg }), ...(side ? { side } : {}),
          })) };
      }
    }
    const roundInfo = round === undefined ? {} : { round };
    if (knownIds.has(movement) && number(seconds, 1, 86400)
        && (kg === undefined || number(kg, 0, 1000)) && (side === undefined || ['Both', 'Left', 'Right'].includes(side))) {
      return { id, date, movement, seconds, kg, ...roundInfo, ...(side === undefined ? {} : { side }) };
    }
    if (knownIds.has(movement) && Number.isInteger(sets) && number(sets, 1, 100)
        && Number.isInteger(reps) && number(reps, 1, 1000)
        && (kg === undefined || number(kg, 0, 1000))) return { id, date, movement, sets, reps, kg, ...roundInfo, ...(['Left', 'Right'].includes(side) ? { side } : {}) };
    throw new Error('The backup contains an invalid activity entry.');
  });
  const routines = value.routines.map(routine => {
    if (!text(routine?.id, 80) || !text(routine.name, 80) || !Array.isArray(routine.items)
        || routine.items.length < 1 || routine.items.length > 100 || !routine.items.every(id => knownIds.has(id))) {
      throw new Error('The backup contains an invalid routine.');
    }
    if (routine.intensity !== undefined && !['Low', 'Moderate', 'High'].includes(routine.intensity)) throw new Error('Invalid routine intensity.');
    if (routine.type !== undefined && !['stretch', 'strength'].includes(routine.type)) throw new Error('Invalid routine type.');
    if (routine.plan !== undefined && (!Array.isArray(routine.plan) || routine.plan.length !== routine.items.length
      || !routine.plan.every(step => step && typeof step === 'object'
        && (step.seconds === undefined || Number.isInteger(step.seconds) && number(step.seconds, 1, 3600))
        && (step.sets === undefined || Number.isInteger(step.sets) && number(step.sets, 1, 100))
        && (step.reps === undefined || Number.isInteger(step.reps) && number(step.reps, 1, 1000))
        && (step.side === undefined || ['Both', 'Left', 'Right'].includes(step.side))))) {
      throw new Error('Invalid routine timing or set count.');
    }
    return { id: routine.id, name: routine.name, items: routine.items.slice(), ...(routine.intensity ? { intensity: routine.intensity } : {}), ...(routine.type ? { type: routine.type } : {}),
      ...(routine.plan ? { plan: routine.plan.map(({ seconds, sets, reps, side }) => ({ ...(seconds === undefined ? {} : { seconds }),
        ...(sets === undefined ? {} : { sets }), ...(reps === undefined ? {} : { reps }), ...(side === undefined ? {} : { side }) })) } : {}) };
  });
  if (value.presets !== undefined && (!value.presets || typeof value.presets !== 'object' || Array.isArray(value.presets)
      || !Object.entries(value.presets).every(([key, preset]) => Object.hasOwn(presetTypes, 'preset-' + key)
        && text(preset?.name, 80) && (preset.defaultName === undefined || typeof preset.defaultName === 'boolean') && Array.isArray(preset.sequence) && preset.sequence.length > 0 && preset.sequence.length <= 100
        && preset.sequence.every(item => Array.isArray(item) && item.length === 2 && stretchPoses.has(item[0])
          && Number.isInteger(item[1]) && number(item[1], 1, 300))))) {
    throw new Error('The backup contains an invalid stretch preset.');
  }
  if (value.steps !== undefined && (!value.steps || typeof value.steps !== 'object' || Array.isArray(value.steps)
      || !Object.entries(value.steps).every(([day, total]) => isDay(day) && Number.isSafeInteger(total) && total >= 0))) {
    throw new Error('The backup contains an invalid step total.');
  }
  if (value.goalMinutes !== undefined && (!Number.isInteger(value.goalMinutes) || !number(value.goalMinutes, 0, 1440))) {
    throw new Error('The backup contains an invalid activity goal.');
  }
  const profile = value.profile;
  if (profile !== undefined && (!profile || typeof profile !== 'object' || Array.isArray(profile)
      || typeof profile.name !== 'string' || profile.name.length > 80 || typeof profile.setup !== 'boolean')) {
    throw new Error('The backup contains an invalid profile.');
  }
  const preferences = value.preferences;
  if (preferences !== undefined && (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)
      || !Object.entries(preferences).every(([key, setting]) => ({
        theme: ['light', 'dark'], chime: ['on', 'off'], language: ['device', 'en', 'fr'],
        scheme: ['navy', 'plum', 'slate', 'red', 'yellow', 'green', 'orange', 'brown', 'lime']
      })[key]?.includes(setting)))) throw new Error('Invalid application preferences.');
  const workouts = value.workouts;
  const entryIds = new Set(entries.filter(entry => knownIds.has(entry.movement)).map(entry => entry.id));
  if (workouts !== undefined && (!Array.isArray(workouts) || !workouts.every(workout =>
    text(workout?.id, 80) && typeof workout.date === 'string' && Number.isFinite(Date.parse(workout.date))
    && Number.isSafeInteger(workout.seconds) && workout.seconds >= 0 && Array.isArray(workout.items)
    && workout.items.length > 0 && (workout.name === undefined || text(workout.name, 80))
    && workout.items.every(id => entryIds.has(id)))
    || new Set(workouts.map(workout => workout.id)).size !== workouts.length
    || new Set(workouts.flatMap(workout => workout.items)).size !== workouts.reduce((count, workout) => count + workout.items.length, 0))) {
    throw new Error('Invalid workout sessions.');
  }
  const favourites = value.favourites;
  if (favourites !== undefined && (!Array.isArray(favourites) || !favourites.every(id => knownIds.has(id)))) {
    throw new Error('Invalid exercise favourites.');
  }
  let freestyleDraft;
  if (value.freestyleDraft !== undefined) {
    const draft = value.freestyleDraft;
    if (!text(draft?.id, 80) || !number(draft.startedAt, 0, Number.MAX_SAFE_INTEGER)
        || !Array.isArray(draft.entries) || draft.entries.length > 100) throw new Error('Invalid unfinished workout.');
    const { entries: draftEntries } = readBackup({ version: 1, entries: draft.entries, routines: [], customExercises });
    if (!draftEntries.every(entry => knownIds.has(entry.movement))
        || new Set(draftEntries.map(entry => entry.id)).size !== draftEntries.length) throw new Error('Invalid unfinished workout.');
    freestyleDraft = { id: draft.id, startedAt: draft.startedAt, entries: draftEntries };
  }
  return { version: 1, ...(workouts === undefined ? {} : { workouts: workouts.map(({ id, date, seconds, items, name }) => ({ id, date, seconds, items: items.slice(), ...(name ? { name } : {}) })) }),
    ...(freestyleDraft ? { freestyleDraft } : {}),
    ...(favourites === undefined ? {} : { favourites: [...new Set(favourites)] }),
    ...(value.customExercises === undefined ? {} : { customExercises: customExercises.map(({ id, name, area, equipment, mode, type, weighted, cue, archived, difficulty }) => ({ id, name, area, equipment, mode, type, weighted, cue, ...(difficulty ? { difficulty } : {}), ...(archived ? { archived } : {}) })) }),
    ...(value.setupNotes === undefined ? {} : { setupNotes: { ...setupNotes } }), ...(profile ? { profile: { name: profile.name, setup: profile.setup } } : {}),
    ...(preferences ? { preferences: { ...preferences } } : {}), entries: normalizeWeights(entries), routines, steps: { ...value.steps },
    ...(value.presets === undefined ? {} : { presets: value.presets }),
    ...(value.goalMinutes === undefined ? {} : { goalMinutes: value.goalMinutes }) };
}

export function mergeBackup(current, incoming) {
  function merge(existing, additions) {
    return [...new Map([...additions, ...existing].map(item => [item.id, item])).values()];
  }
  const goalMinutes = current.goalMinutes ?? incoming.goalMinutes;
  const preferred = current.entries.filter(entry => entry.movement === 'bodyweight' && !entry.inactive).map(entry => entry.id);
  return { version: 1,
    ...(current.favourites || incoming.favourites ? { favourites: [...new Set([...(current.favourites ?? []), ...(incoming.favourites ?? [])])] } : {}),
    ...(current.workouts || incoming.workouts ? { workouts: merge(current.workouts ?? [], incoming.workouts ?? []) } : {}),
    ...(current.customExercises || incoming.customExercises ? { customExercises: merge(current.customExercises ?? [], incoming.customExercises ?? []) } : {}),
    ...(current.setupNotes || incoming.setupNotes ? { setupNotes: { ...incoming.setupNotes, ...current.setupNotes } } : {}),
    ...(current.profile || incoming.profile ? { profile: current.profile ?? incoming.profile } : {}),
    ...(current.preferences || incoming.preferences ? { preferences: { ...incoming.preferences, ...current.preferences } } : {}),
    entries: normalizeWeights(merge(current.entries, incoming.entries), preferred),
    routines: merge(current.routines, incoming.routines), steps: { ...incoming.steps, ...current.steps },
    ...(current.presets || incoming.presets ? { presets: { ...incoming.presets, ...current.presets } } : {}),
    ...(goalMinutes === undefined ? {} : { goalMinutes }) };
}

export function addActivity(current, entry) {
  if (current.entries.some(existing => existing.id === entry.id)) return current;
  if (entry.movement === 'bodyweight') {
    const day = entry.day ?? localDay(new Date(entry.date));
    if (activeWeight(current.entries, day)) throw new Error('A weight is already recorded for that day.');
  }
  return { ...current, entries: [...current.entries, entry] };
}

// A routine file deliberately includes only structure and custom definitions.
export function makeRoutineShare(routine, customExercises = []) {
  if (!Array.isArray(routine?.items)) throw new Error('Invalid routine.');
  const clean = readBackup({ version: 1, entries: [], routines: [routine], customExercises: customExercises
    .filter(item => routine.items.includes(item.id)) });
  return { format: 'move-routine', version: 1, routine: clean.routines[0], exercises: clean.customExercises };
}

export function importRoutineShare(file, newId) {
  if (file?.format !== 'move-routine' || file.version !== 1 || !Array.isArray(file.exercises)) {
    throw new Error('Choose a Move routine file.');
  }
  const clean = makeRoutineShare(file.routine, file.exercises);
  const replacements = new Map(clean.exercises.map(item => [item.id, 'custom-' + newId()]));
  const exercises = clean.exercises.map(item => ({ ...item, id: replacements.get(item.id), archived: false }));
  const routine = { ...clean.routine, id: newId(), items: clean.routine.items.map(id => replacements.get(id) ?? id) };
  return { routine, exercises };
}
