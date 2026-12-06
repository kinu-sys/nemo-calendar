import type { Calendar } from '@/types/database';

export function calendarLabel(calendar: Calendar, calendars: Calendar[]) {
  const hasDuplicate = calendars.some(({ id, name }) => id !== calendar.id && name === calendar.name);
  return hasDuplicate ? `${calendar.name}（${calendar.invite_code}）` : calendar.name;
}
