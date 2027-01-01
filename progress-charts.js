import { locale } from './i18n.js';

export function measurementPoints(entries, measure) {
  return entries.map(entry => ({ time: Date.parse(entry.day ? entry.day + 'T' + (entry.time ?? '12:00') : entry.date), value: measure(entry) }))
    .filter(point => Number.isFinite(point.time) && Number.isFinite(point.value))
    .sort((a, b) => a.time - b.time);
}

export function timedActivityByDay(entries, period = 'day') {
  const days = new Map();
  for (const entry of entries) {
    if (!entry.seconds) continue;
    const date = new Date(entry.day ? entry.day + 'T12:00:00' : entry.date);
    date.setHours(0, 0, 0, 0);
    if (period === 'week') date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    if (period === 'month') date.setDate(1);
    const time = date.getTime();
    days.set(time, (days.get(time) ?? 0) + entry.seconds / 60);
  }
  return [...days].sort(([a], [b]) => a - b).map(([time, value]) => ({ time, value }));
}

// QA-016. Calendar arithmetic avoids treating daylight-saving days as 24 hours.
export function calendarPeriod(anchor, period, offset = 0) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (period === 'month') start.setMonth(start.getMonth() + offset, 1);
  else if (period === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7 + offset * 7);
  else start.setDate(start.getDate() + offset);
  const end = new Date(start);
  if (period === 'month') end.setMonth(end.getMonth() + 1);
  else end.setDate(end.getDate() + (period === 'week' ? 7 : 1));
  return { start, end };
}

export function valueScale(points, zoom) {
  let minimum = Infinity;
  let maximum = 0;
  for (const { value } of points) {
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  const low = zoom ? Math.max(0, minimum - .25) : 0;
  const high = zoom ? maximum + .25 : Math.max(1, maximum);
  const rawStep = (high - low) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 5, 10].find(factor => factor * magnitude >= rawStep)) * magnitude;
  return { low: Math.floor(low / step) * step, high: Math.ceil(high / step) * step, step };
}

export function drawProgressChart(canvas, points, { trend = false, zoom = false } = {}) {
  const width = Math.floor(canvas.clientWidth);
  if (!width || !points.length) return;
  const height = 206;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  const colors = getComputedStyle(canvas);
  const color = name => colors.getPropertyValue(name).trim();
  const left = 47;
  const right = width - 18;
  const top = 14;
  const bottom = height - 31;
  const { low, high, step } = valueScale(points, zoom);
  const y = value => bottom - (value - low) / (high - low) * (bottom - top);
  const first = points[0].time;
  const last = points.at(-1).time;
  const barWidth = Math.max(2, Math.min(20, (right - left) / Math.max(3, points.length * 1.5)));
  const x = time => first === last ? (left + right) / 2
    : left + barWidth / 2 + (time - first) / (last - first) * (right - left - barWidth);

  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let tick = 0; tick <= Math.round((high - low) / step); tick += 1) {
    const value = low + tick * step;
    const level = y(value);
    ctx.strokeStyle = color('--line');
    ctx.beginPath();
    ctx.moveTo(left, level);
    ctx.lineTo(right, level);
    ctx.stroke();
    ctx.fillStyle = color('--muted');
    ctx.fillText(Number(value.toFixed(2)).toLocaleString(locale), left - 7, level, left - 8);
  }

  ctx.fillStyle = color('--figure-alt');
  ctx.globalAlpha = trend ? .58 : .88;
  for (const point of points) {
    const level = y(point.value);
    ctx.fillRect(x(point.time) - barWidth / 2, Math.min(level, bottom - 2), barWidth, Math.max(2, bottom - level));
  }
  ctx.globalAlpha = 1;
  if (trend) {
    ctx.strokeStyle = color('--accent');
    ctx.fillStyle = color('--accent');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x(first), y(points[0].value));
    for (const point of points.slice(1)) ctx.lineTo(x(point.time), y(point.value));
    ctx.stroke();
    for (const point of points) {
      ctx.beginPath();
      ctx.arc(x(point.time), y(point.value), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const firstDate = new Date(first);
  const lastDate = new Date(last);
  const sameDay = firstDate.toDateString() === lastDate.toDateString();
  const showYear = firstDate.getFullYear() !== lastDate.getFullYear() || lastDate.getFullYear() !== new Date().getFullYear();
  const label = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', ...(showYear && { year: '2-digit' }) });
  ctx.fillStyle = color('--muted');
  if (sameDay) {
    ctx.textAlign = 'center';
    ctx.fillText(label.format(firstDate), (left + right) / 2, height - 14);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(label.format(firstDate), left, height - 14);
    if (right - left >= 235 && last - first >= 3 * 86400000) {
      ctx.textAlign = 'center';
      ctx.fillText(label.format(new Date((first + last) / 2)), (left + right) / 2, height - 14);
    }
    ctx.textAlign = 'right';
    ctx.fillText(label.format(lastDate), right, height - 14);
  }
}
