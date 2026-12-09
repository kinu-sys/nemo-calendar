import type { CalendarEvent } from '@/types/database';

export type MultiDayEvent = CalendarEvent & { end_date: string };

export function isMultiDayEvent(event: CalendarEvent): event is MultiDayEvent {
  return Boolean(event.end_date && event.end_date > event.date);
}

export function getWeekEventBands(events: MultiDayEvent[], dates: string[], firstColumn: number) {
  const laneEnds: number[] = [];
  const firstDate = dates[0];
  const lastDate = dates[dates.length - 1];
  const bands = events
    .filter((event) => event.date <= lastDate && event.end_date >= firstDate)
    .sort((a, b) => a.date.localeCompare(b.date) || b.end_date.localeCompare(a.end_date) || a.id.localeCompare(b.id))
    .map((event) => {
      const start = event.date < firstDate ? 0 : dates.indexOf(event.date);
      const end = event.end_date > lastDate ? dates.length - 1 : dates.indexOf(event.end_date);
      const availableLane = laneEnds.findIndex((laneEnd) => laneEnd < start);
      const lane = availableLane === -1 ? laneEnds.length : availableLane;
      laneEnds[lane] = end;
      return {
        event,
        lane,
        startColumn: firstColumn + start,
        endColumn: firstColumn + end,
        visibleStart: dates[start],
        visibleEnd: dates[end],
      };
    });
  return { bands, laneCount: laneEnds.length };
}
