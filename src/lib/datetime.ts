import { formatInTimeZone } from 'date-fns-tz';
import { zhCN } from 'date-fns/locale';

/**
 * A date and a time, in the learner's own time zone. The API stores UTC, so
 * the zone has to be given; the browser's zone would be wrong for a learner
 * whose account says otherwise.
 */
export function formatDateTime(iso: string, timezone: string): string {
  try {
    return formatInTimeZone(iso, timezone, 'yyyy-MM-dd HH:mm', { locale: zhCN });
  } catch {
    return iso;
  }
}

/** A date without a time, in the learner's own time zone. */
export function formatDate(iso: string, timezone: string): string {
  try {
    return formatInTimeZone(iso, timezone, 'yyyy-MM-dd', { locale: zhCN });
  } catch {
    return iso;
  }
}

/**
 * How long from now, in words. Used for "due in 5 minutes" and "due 2 days
 * ago". The unit is chosen from the distance, and the zone only matters for
 * the boundary between "today" and "tomorrow".
 */
export function formatRelative(iso: string, timezone: string, now = new Date()): string {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return iso;

  const diffMs = target.getTime() - now.getTime();
  const minutes = Math.round(diffMs / 60_000);

  if (Math.abs(minutes) < 1) return '刚刚';
  if (minutes > 0) {
    if (minutes < 60) return `${minutes} 分钟后`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} 小时后`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days} 天后`;
    return formatDate(iso, timezone);
  }

  const ago = Math.abs(minutes);
  if (ago < 60) return `${ago} 分钟前`;
  const hours = Math.round(ago / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天前`;
  return formatDate(iso, timezone);
}

/**
 * The gap until the next review, in words. The API gives the interval in
 * minutes; a day is 1440 of them.
 */
export function formatInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`;
  if (minutes < 1440) {
    const hours = Math.round(minutes / 60);
    return `${hours} 小时`;
  }
  const days = Math.round(minutes / 1440);
  return `${days} 天`;
}

/**
 * The day a `YYYY-MM-DD` string names, as a short label. The string is a
 * local day already, so it is never handed to `Date`: that would read it as
 * UTC midnight and shift it a day.
 */
export function formatDayLabel(date: string): string {
  const [, month, day] = date.split('-');
  if (!month || !day) return date;
  return `${Number(month)} 月 ${Number(day)} 日`;
}

/** The weekday of a `YYYY-MM-DD` string, as a short name. */
export function formatWeekday(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return '';
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[new Date(year, month - 1, day).getDay()] ?? '';
}
