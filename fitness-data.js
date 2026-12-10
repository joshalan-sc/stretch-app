import { exercises } from './exercises.js';
import { stretches } from './library.js';

export const activityTypes = { walk: 'Walk', swim: 'Swim', football: 'Football', cycling: 'Cycling', other: 'Other activity' };
export const presetTypes = { 'preset-5': 'Wake Up', 'preset-10': 'Full Body · 10 min', 'preset-15': 'Full Body · 15 min' };

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

export function isDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && localDay(new Date(value + 'T12:00:00')) === value;
}

export const movements = [
  ...exercises,
  ...stretches.map(stretch => ({
    id: 'stretch-' + stretch.pose, name: stretch.name, mode: 'seconds',
    pose: stretch.pose, side: stretch.side, floor: stretch.position !== 'standing',
    equipment: stretch.type === 'Strength' ? 'Bodyweight' : 'Stretch library',
    area: stretch.type === 'Strength' ? (stretch.pose === 'bridgeHold' ? 'Hamstrings & glutes' : 'Core') : undefined,
    cue: stretch.cue,
  })),
];
const ids = new Set(movements.map(movement => movement.id));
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
    const { id, date, movement, sets, reps, seconds, kg, day, note, side } = entry;
    if (Object.hasOwn(activityTypes, movement)
        && (seconds === undefined || number(seconds, 1, 86400))
        && (day === undefined || isDay(day)) && (note === undefined || text(note, 160))) {
      return { id, date, movement, ...(seconds === undefined ? {} : { seconds }),
        ...(day === undefined ? {} : { day }), ...(note === undefined ? {} : { note }) };
    }
    if (Object.hasOwn(presetTypes, movement) && number(seconds, 1, 900)) return { id, date, movement, seconds };
    if (movement === 'bodyweight' && number(kg, .1, 1000)) return { id, date, movement, kg };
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
    return { id: routine.id, name: routine.name, items: routine.items.slice() };
  });
  if (value.steps !== undefined && (!value.steps || typeof value.steps !== 'object' || Array.isArray(value.steps)
      || !Object.entries(value.steps).every(([day, total]) => isDay(day) && Number.isSafeInteger(total) && total >= 0))) {
    throw new Error('The backup contains an invalid step total.');
  }
  return { version: 1, entries, routines, steps: { ...value.steps } };
}

export function mergeBackup(current, incoming) {
  function merge(existing, additions) {
    return [...new Map([...additions, ...existing].map(item => [item.id, item])).values()];
  }
  return { version: 1, entries: merge(current.entries, incoming.entries),
    routines: merge(current.routines, incoming.routines), steps: { ...incoming.steps, ...current.steps } };
}

export function addActivity(current, entry) {
  if (current.entries.some(existing => existing.id === entry.id)) return current;
  return { ...current, entries: [...current.entries, entry] };
}
