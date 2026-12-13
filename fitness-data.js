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
    equipment: stretch.type === 'Strength' ? 'Bodyweight' : 'Stretch library',
    area: stretch.type === 'Strength' ? (stretch.pose === 'bridgeHold' ? 'Hamstrings & glutes' : 'Core') : undefined,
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
  const entries = value.entries.map(entry => {
    if (!text(entry?.id, 80) || typeof entry.date !== 'string' || !Number.isFinite(Date.parse(entry.date))) {
      throw new Error('The backup contains an invalid activity entry.');
    }
    const { id, date, movement, sets, reps, seconds, kg, day, note, side, time, inactive, distance, routineName, activityLabel } = entry;
    if (Object.hasOwn(activityLabels, movement)
        && (seconds === undefined || number(seconds, 1, 86400))
        && (day === undefined || isDay(day)) && (note === undefined || text(note, 160))
        && (distance === undefined || (['cycling', 'walk'].includes(movement) && number(distance, .001, 10000)))
        && (activityLabel === undefined || (movement === 'other' && text(activityLabel, 80)))) {
      return { id, date, movement, ...(seconds === undefined ? {} : { seconds }),
        ...(day === undefined ? {} : { day }), ...(note === undefined ? {} : { note }),
        ...(distance === undefined ? {} : { distance }), ...(activityLabel === undefined ? {} : { activityLabel }) };
    }
    if (Object.hasOwn(presetTypes, movement) && number(seconds, 1, 86400)
        && (routineName === undefined || text(routineName, 80))) {
      return { id, date, movement, seconds, ...(routineName === undefined ? {} : { routineName }) };
    }
    if (movement === 'bodyweight' && number(kg, .1, 1000)
        && (day === undefined || isDay(day)) && (time === undefined || (typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))
        && (inactive === undefined || typeof inactive === 'boolean')) {
      const timestamp = new Date(date);
      return { id, date, movement, kg, day: day ?? localDay(timestamp), time: time ?? localTime(timestamp),
        ...(inactive ? { inactive: true } : {}) };
    }
    if (ids.has(movement) && number(seconds, 1, 86400)
        && (kg === undefined || number(kg, 0, 1000)) && (side === undefined || ['Both', 'Left', 'Right'].includes(side))) {
      return { id, date, movement, seconds, kg, ...(side === undefined ? {} : { side }) };
    }
    if (ids.has(movement) && Number.isInteger(sets) && number(sets, 1, 100)
        && Number.isInteger(reps) && number(reps, 1, 1000)
        && (kg === undefined || number(kg, 0, 1000))) return { id, date, movement, sets, reps, kg };
    throw new Error('The backup contains an invalid activity entry.');
  });
  const routines = value.routines.map(routine => {
    if (!text(routine?.id, 80) || !text(routine.name, 80) || !Array.isArray(routine.items)
        || routine.items.length < 1 || routine.items.length > 100 || !routine.items.every(id => ids.has(id))) {
      throw new Error('The backup contains an invalid routine.');
    }
    if (routine.type !== undefined && !['stretch', 'strength'].includes(routine.type)) throw new Error('Invalid routine type.');
    return { id: routine.id, name: routine.name, items: routine.items.slice(), ...(routine.type ? { type: routine.type } : {}) };
  });
  if (value.presets !== undefined && (!value.presets || typeof value.presets !== 'object' || Array.isArray(value.presets)
      || !Object.entries(value.presets).every(([key, preset]) => Object.hasOwn(presetTypes, 'preset-' + key)
        && text(preset?.name, 80) && Array.isArray(preset.sequence) && preset.sequence.length > 0 && preset.sequence.length <= 100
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
  return { version: 1, entries: normalizeWeights(entries), routines, steps: { ...value.steps },
    ...(value.presets === undefined ? {} : { presets: value.presets }),
    ...(value.goalMinutes === undefined ? {} : { goalMinutes: value.goalMinutes }) };
}

export function mergeBackup(current, incoming) {
  function merge(existing, additions) {
    return [...new Map([...additions, ...existing].map(item => [item.id, item])).values()];
  }
  const goalMinutes = current.goalMinutes ?? incoming.goalMinutes;
  const preferred = current.entries.filter(entry => entry.movement === 'bodyweight' && !entry.inactive).map(entry => entry.id);
  return { version: 1, entries: normalizeWeights(merge(current.entries, incoming.entries), preferred),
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
