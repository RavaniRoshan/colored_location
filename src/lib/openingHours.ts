/**
 * Minimal OSM opening_hours parser for the forms actually present in seed
 * data (day ranges + HH:MM-HH:MM ranges, ';' and ',' separators, 24/7).
 * Anything unsupported returns 'unknown' — absent/unsupported hours must
 * NEVER render as closed. Times/checks are evaluated in Asia/Kolkata.
 */

export type OpenState = 'open' | 'closing-soon' | 'closed' | 'unknown';

const DAY_INDEX: Record<string, number> = { Su: 0, Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6 };

interface Range { start: number; end: number } // minutes since midnight; end may be <= start (overnight)

function istParts(date: Date): { weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date);
  const weekday = (parts.find((p) => p.type === 'weekday')?.value ?? '').slice(0, 2); // Mon->Mo, Tue->Tu, ...
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return { weekday, minutes: hour * 60 + minute };
}

function parseDayToken(token: string): number[] | null {
  const t = token.trim();
  const range = t.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)$/);
  if (range) {
    const a = DAY_INDEX[range[1]], b = DAY_INDEX[range[2]];
    if (a === undefined || b === undefined) return null;
    const days: number[] = [];
    for (let d = a; ; d = (d + 1) % 7) { days.push(d); if (d === b) break; }
    return days;
  }
  const single = DAY_INDEX[t];
  return single === undefined ? null : [single];
}

/** Parse one `DD-DD HH:MM-HH:MM` group; returns null when unsupported. */
function parseGroup(group: string): { days: number[]; ranges: Range[] } | null {
  const m = group.trim().match(/^([A-Za-z,\-\s]+?)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
  if (!m) return null;
  const days: number[] = [];
  for (const tok of m[1].split(',')) {
    const parsed = parseDayToken(tok);
    if (!parsed) return null;
    days.push(...parsed);
  }
  const toMin = (s: string) => { const [h, mi] = s.split(':').map(Number); return h * 60 + mi; };
  return { days, ranges: [{ start: toMin(m[2]), end: toMin(m[3]) }] };
}

export function openState(spec: string | null | undefined, date: Date): OpenState {
  if (!spec || !spec.trim()) return 'unknown';
  const trimmed = spec.trim();
  if (trimmed === '24/7') return 'open';

  const groups = trimmed.split(';').map(parseGroup);
  if (groups.some((g) => g === null)) return 'unknown';

  const { weekday, minutes } = istParts(date);
  const todayIdx = DAY_INDEX[weekday];
  if (todayIdx === undefined) return 'unknown';

  let matchedToday = false;
  for (const g of groups as NonNullable<ReturnType<typeof parseGroup>>[]) {
    // Overnight spill: range started yesterday (end <= start, now < end).
    for (const r of g.ranges) {
      const overnight = r.end <= r.start;
      const yesterday = (todayIdx + 6) % 7;
      if (overnight && g.days.includes(yesterday) && minutes < r.end) return minutes >= r.end - 60 ? 'closing-soon' : 'open';
    }
    if (!g.days.includes(todayIdx)) continue;
    matchedToday = true;
    for (const r of g.ranges) {
      const overnight = r.end <= r.start;
      const effectiveEnd = overnight ? r.end + 1440 : r.end;
      if (minutes >= r.start && minutes < effectiveEnd) {
        return effectiveEnd - minutes <= 60 ? 'closing-soon' : 'open';
      }
    }
  }
  return matchedToday ? 'closed' : 'unknown';
}

export function openStateLabel(state: OpenState): string {
  return {
    open: 'Open now (seed hours)',
    'closing-soon': 'Closing soon (seed hours)',
    closed: 'Closed now (seed hours)',
    unknown: 'Hours unknown — seeded data absent, not closed',
  }[state];
}
