/**
 * Typical crowd/vibe heuristics — PROPOSALS, not measurements.
 * There is no free live crowd API (research §3); these functions produce
 * time-of-day × place-type priors that MUST be labeled "typical, not live"
 * wherever shown. Validate against local observation before strengthening.
 */

export type DayPart = 'night' | 'morning' | 'midday' | 'evening';

export function istHour(date: Date): number {
  const s = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false,
  }).format(date);
  return Number(s) % 24;
}

export function dayPart(hour: number): DayPart {
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'midday';
  return 'evening';
}

/** Busy-ness priors 0-100 by category × day-part [night, morning, midday, evening]. */
const BUSY_PRIORS: Record<string, [number, number, number, number]> = {
  cafe: [10, 45, 70, 60],
  restaurant: [5, 25, 85, 80],
  fast_food: [5, 30, 85, 80],
  library: [0, 60, 75, 55],
  hotel: [30, 50, 60, 70],
  bank: [0, 55, 70, 45],
  fuel: [25, 55, 60, 65],
  hospital: [35, 70, 75, 65],
  landmark: [5, 40, 55, 70],
  transport: [10, 70, 75, 80],
};
const DEFAULT_PRIOR: [number, number, number, number] = [10, 40, 50, 50];

export interface TypicalCrowd {
  /** 0 = empty, 100 = packed (typical pattern, NOT live). */
  busyScore: number;
  label: string;
  dayPart: DayPart;
  basis: 'typical-not-live';
}

export function typicalCrowd(category: string, date: Date): TypicalCrowd {
  const part = dayPart(istHour(date));
  const idx = { night: 0, morning: 1, midday: 2, evening: 3 }[part];
  const busyScore = (BUSY_PRIORS[category] ?? DEFAULT_PRIOR)[idx];
  const label =
    busyScore >= 75 ? 'Typically packed' :
    busyScore >= 55 ? 'Typically busy' :
    busyScore >= 35 ? 'Typically moderate' :
    busyScore >= 15 ? 'Typically quiet' : 'Typically empty';
  return { busyScore, label, dayPart: part, basis: 'typical-not-live' };
}

/** Vibe as liveliness: 0 = calm, 100 = lively. Derived from category + typical busy-ness. */
export interface TypicalVibe {
  liveliness: number;
  label: string;
  basis: 'seed-heuristic';
}

const VIBE_BASE: Record<string, number> = {
  library: 5, cafe: 35, restaurant: 55, fast_food: 65, hotel: 40,
  bank: 30, fuel: 35, hospital: 25, landmark: 45, transport: 60,
};

export function typicalVibe(category: string, date: Date, lit: string | null): TypicalVibe {
  const busy = typicalCrowd(category, date).busyScore;
  const base = VIBE_BASE[category] ?? 40;
  let liveliness = Math.round(base * 0.7 + busy * 0.3 + (lit === 'yes' ? -5 : 0));
  liveliness = Math.max(0, Math.min(100, liveliness));
  const label = liveliness >= 65 ? 'Lively' : liveliness >= 40 ? 'Moderate buzz' : 'Calm';
  return { liveliness, label, basis: 'seed-heuristic' };
}
