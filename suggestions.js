// Keep one suggestion per local day and postpone unseen additions until the next cycle.
export function rotateSuggestion(saved, available, day, random = Math.random) {
  const ids = [...new Set(available)];
  if (!ids.length) return null;
  const valid = Array.isArray(saved?.order) && Number.isInteger(saved.position)
    && saved.position >= 0 && saved.order[saved.position] === saved.current && typeof saved.day === 'string';
  if (valid && saved.day === day && ids.includes(saved.current)) return saved;

  const remaining = valid ? [...new Set(saved.order.slice(saved.position + 1))].filter(id => ids.includes(id)) : [];
  if (remaining.length) {
    const order = [...saved.order.slice(0, saved.position + 1), ...remaining];
    return { day, order, position: saved.position + 1, current: remaining[0] };
  }
  for (let index = ids.length - 1; index > 0; index--) {
    const pick = Math.floor(random() * (index + 1));
    [ids[index], ids[pick]] = [ids[pick], ids[index]];
  }
  if (ids.length > 1 && ids[0] === saved?.current) [ids[0], ids[1]] = [ids[1], ids[0]];
  return { day, order: ids, position: 0, current: ids[0] };
}
