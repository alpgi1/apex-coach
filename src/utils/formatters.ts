import { msg, locale } from '../i18n/language';
/* ─────────────────────────────────────────────────────────────
   Date helpers
───────────────────────────────────────────────────────────── */

export const isSameDay = (a: Date, b: Date): boolean =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const isToday = (d: Date): boolean => isSameDay(d, new Date());

/** Returns how many days ago an ISO date string is (fractional). */
export const daysAgo = (isoDate: string): number =>
    (Date.now() - new Date(isoDate).getTime()) / (24 * 60 * 60 * 1000);

/** "Mar 22" — compact, no weekday */
export const formatDateShort = (iso: string): string =>
    new Date(iso).toLocaleDateString(locale(), { month: 'short', day: 'numeric' });

/** "Mar 22, 2026" — medium, with year */
export const formatDateMedium = (iso: string): string =>
    new Date(iso).toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });

/** "Mon, Mar 22" */
export const formatDate = (iso: string): string =>
    new Date(iso).toLocaleDateString(locale(), {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });

/** "Sunday, March 22, 2026" — for detail screens */
export const formatDateLong = (iso: string): string =>
    new Date(iso).toLocaleDateString(locale(), {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });

/* ─────────────────────────────────────────────────────────────
   Duration helpers
───────────────────────────────────────────────────────────── */

/** "45m" or "1h 30m". Returns "--" if end is null. */
export const formatDuration = (start: string, end: string | null): string => {
    if (!end) return '--';
    const elapsed = Math.max(0, Date.parse(end) - Date.parse(start));
    if (elapsed < 60000) return `${Math.round(elapsed / 1000)} ${msg('sn')}`;
    const mins = Math.round(elapsed / 60000);
    if (mins < 60) return `${mins} ${msg('dk')}`;
    return `${Math.floor(mins / 60)} ${msg('sa')} ${mins % 60} ${msg('dk')}`;
};

/** "05:30" countdown/timer display. */
export const formatTimer = (totalSeconds: number): string => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/* ─────────────────────────────────────────────────────────────
   Volume helpers
───────────────────────────────────────────────────────────── */

/** "1.2k" or "800". No unit suffix — callers add "kg" as needed. */
export const formatVolume = (kg: number): string =>
    kg >= 1000 ? `${(kg / 1000).toFixed(1)}k` : `${kg.toLocaleString(locale())}`;

/* ─────────────────────────────────────────────────────────────
   RPE helpers
───────────────────────────────────────────────────────────── */

/** Returns a hex color for a given RPE value (for StyleSheet usage). */
export const getRpeHexColor = (rpe: number): string => {
    if (rpe <= 7) return '#08785E';
    if (rpe <= 8.5) return '#945400';
    return '#C73541';
};

/** Returns a NativeWind text className for a given RPE value. */
export const getRpeTextClass = (rpe: number | undefined): string => {
    if (rpe === undefined) return 'text-muted';
    if (rpe <= 7) return 'text-green-800';
    if (rpe <= 8.5) return 'text-yellow-800';
    return 'text-red-800';
};

/** Returns NativeWind bg+text classNames for RPE badge display. */
export const getRpeBadgeClass = (rpe: number | null): string => {
    if (rpe === null) return 'bg-soft text-muted';
    if (rpe <= 7) return 'bg-green-500/20 text-green-800';
    if (rpe <= 8.5) return 'bg-yellow-500/20 text-yellow-800';
    return 'bg-red-500/20 text-red-800';
};

/** Human-readable RPE label. */
export const getRpeLabel = (rpe: number): string => {
    if (rpe === 10) return msg('En yüksek efor');
    if (rpe === 9.5) return msg('Sınıra çok yakın');
    if (rpe === 9) return msg('1 tekrar daha');
    if (rpe === 8.5) return msg('1–2 tekrar daha');
    if (rpe === 8) return msg('2 tekrar daha');
    if (rpe === 7.5) return msg('2–3 tekrar daha');
    if (rpe === 7) return msg('3 tekrar daha');
    if (rpe === 6.5) return msg('3–4 tekrar daha');
    if (rpe === 6) return msg('4 tekrar daha');
    return msg('Isınma');
};
