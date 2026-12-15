/**
 * Device-local crowd reports (stateless MVP).
 * Reports NEVER leave the device, never recolor zones for anyone else, and
 * expire: fresh <30d, fading 30-90d (shown dimmed), dropped after 90d.
 * Stored values are untrusted on read — validated shape, rendered as text.
 */
export type ReportKind = 'crowded-now' | 'quiet-now' | 'well-lit-now' | 'open-now' | 'closed-now';

export interface LocalReport {
  id: string;
  zoneId: string;
  kind: ReportKind;
  createdAt: string; // ISO
}

export const REPORTS_KEY = 'cl-reports-v1';
const DAY_MS = 86_400_000;

export function reportStatus(report: LocalReport, nowMs: number): 'fresh' | 'fading' | 'expired' {
  const ageMs = nowMs - Date.parse(report.createdAt);
  if (!Number.isFinite(ageMs) || ageMs < 0) return 'expired';
  if (ageMs <= 30 * DAY_MS) return 'fresh';
  if (ageMs <= 90 * DAY_MS) return 'fading';
  return 'expired';
}

export function pruneReports(reports: LocalReport[], nowMs: number): LocalReport[] {
  return reports.filter((r) => reportStatus(r, nowMs) !== 'expired');
}

const KINDS: ReportKind[] = ['crowded-now', 'quiet-now', 'well-lit-now', 'open-now', 'closed-now'];

export function parseReports(raw: string | null): LocalReport[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter((r): r is LocalReport => {
      const x = r as LocalReport;
      return typeof x?.id === 'string' && typeof x?.zoneId === 'string'
        && KINDS.includes(x.kind) && typeof x.createdAt === 'string'
        && Number.isFinite(Date.parse(x.createdAt));
    });
  } catch {
    return [];
  }
}

export function loadReports(nowMs = Date.now()): LocalReport[] {
  try {
    return pruneReports(parseReports(localStorage.getItem(REPORTS_KEY)), nowMs);
  } catch {
    return [];
  }
}

export function saveReports(reports: LocalReport[]): void {
  try { localStorage.setItem(REPORTS_KEY, JSON.stringify(reports)); } catch { /* private mode / quota: reports simply do not persist */ }
}

export function clearReports(): void {
  try { localStorage.removeItem(REPORTS_KEY); } catch { /* ignore */ }
}

export function reportKindLabel(kind: ReportKind): string {
  return {
    'crowded-now': 'Crowded now',
    'quiet-now': 'Quiet now',
    'well-lit-now': 'Well-lit now',
    'open-now': 'Open now',
    'closed-now': 'Closed now (seed hours may be stale)',
  }[kind];
}
