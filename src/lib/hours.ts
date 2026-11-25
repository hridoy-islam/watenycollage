/**
 * Decimal hours as HH:mm - 7.5 → "07:30", 210 → "210:00". Every holiday and
 * leave figure is shown this way. Negative figures (a balance can go below
 * zero) keep their sign: -3.25 → "-03:15".
 */
export const formatHHmm = (hours?: number | string | null): string => {
  const value = Number(hours || 0);
  if (!Number.isFinite(value)) return '00:00';
  const totalMinutes = Math.round(Math.abs(value) * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${value < 0 && totalMinutes > 0 ? '-' : ''}${hh}:${mm}`;
};

/** Minutes between two `HH:mm` times on one day (an overnight end wraps), as decimal hours. */
export const hoursBetween = (startTime?: string, endTime?: string): number => {
  const parse = (t?: string) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec((t || '').trim());
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const start = parse(startTime);
  const end = parse(endTime);
  if (start === null || end === null) return 0;
  const minutes = end >= start ? end - start : end + 24 * 60 - start;
  return minutes / 60;
};
