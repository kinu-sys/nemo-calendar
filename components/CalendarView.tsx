'use client';

import React from 'react';
import { CalendarEvent } from '@/types/database';
import { HandDrawnSvg } from './HandDrawnSvg';
import Image from 'next/image';
import { getJapaneseHolidays } from '@/lib/japaneseHolidays';
import { sortEventsByStartTime } from '@/lib/eventOrder';
import { getWeekEventBands, isMultiDayEvent, type MultiDayEvent } from '@/lib/eventSpans';

interface CalendarViewProps {
  weekStartsOn: 0 | 1;
  currentDate: Date;
  selectedDateStr: string;
  events: Record<string, CalendarEvent[]>;
  multiDayEvents: MultiDayEvent[];
  journalDates?: ReadonlySet<string>;
  onSelectDate: (dateStr: string) => void;
  onOpenDate: (dateStr: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onChangeMonth: (year: number, month: number) => void;
  onToday: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  weekStartsOn,
  currentDate,
  selectedDateStr,
  events,
  multiDayEvents,
  journalDates,
  onSelectDate,
  onOpenDate,
  onEditEvent,
  onPrevMonth,
  onNextMonth,
  onChangeMonth,
  onToday,
}) => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const years = Array.from({ length: 201 }, (_, i) => year - 100 + i);

  const firstDay = (new Date(year, month, 1).getDay() - weekStartsOn + 7) % 7;
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  const orderedWeekdays = [...weekdays.slice(weekStartsOn), ...weekdays.slice(0, weekStartsOn)];
  const lastDate = new Date(year, month + 1, 0).getDate();
  const prevLastDate = new Date(year, month, 0).getDate();
  const nextDayCount = (7 - ((firstDay + lastDate) % 7)) % 7;

  const realToday = new Date();
  const isCurrentMonth = realToday.getFullYear() === year && realToday.getMonth() === month;
  const holidays = getJapaneseHolidays(year);

  const handleDateClick = (event: React.MouseEvent, date: string) => {
    // Keyboard activation of a button has a click count of zero.
    if (event.detail === 0 || !window.matchMedia('(orientation: landscape)').matches) {
      onOpenDate(date);
    } else if (event.detail === 1) {
      onSelectDate(date);
    }
  };

  const handleDateDoubleClick = (date: string) => {
    if (window.matchMedia('(orientation: landscape)').matches) {
      onOpenDate(date);
    }
  };

  const handleEventClick = (click: React.MouseEvent, event: CalendarEvent, date: string) => {
    click.stopPropagation();
    if (click.detail === 0 && window.matchMedia('(orientation: landscape)').matches) {
      onEditEvent(event);
    } else {
      handleDateClick(click, date);
    }
  };

  const handleEventDoubleClick = (click: React.MouseEvent, event: CalendarEvent) => {
    click.stopPropagation();
    if (window.matchMedia('(orientation: landscape)').matches) {
      onEditEvent(event);
    }
  };

  // 前月のパディング日数
  const prevDays = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    prevDays.push(prevLastDate - i);
  }

  // 当月の日付
  const currentMonthDays = Array.from({ length: lastDate }, (_, index) => {
    const day = index + 1;
    const dayOfWeek = new Date(year, month, day).getDay();
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      day,
      dayOfWeek,
      dateKey,
      isToday: isCurrentMonth && realToday.getDate() === day,
      isSelected: dateKey === selectedDateStr,
      holidayName: holidays.get(dateKey),
      dayEvents: sortEventsByStartTime(events[dateKey]?.filter((event) => !isMultiDayEvent(event))),
    };
  });

  const weeks = Array.from({ length: (firstDay + lastDate + nextDayCount) / 7 }, (_, week) => {
    const start = Math.max(0, week * 7 - firstDay);
    const end = (week + 1) * 7 - firstDay;
    const dates = currentMonthDays.slice(start, end).map(({ dateKey }) => dateKey);
    return getWeekEventBands(multiDayEvents, dates, week === 0 ? firstDay + 1 : 1);
  });

  return (
    <section className="journal-calendar flex min-w-0 flex-col">
      {/* 月ナビゲーション */}
      <div className="journal-month-nav flex justify-between items-center mb-2 px-1">
        <div className="journal-month-controls flex items-center gap-5">
          <button
            type="button"
            onClick={onPrevMonth}
            className="journal-month-button flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-accent focus-visible:ring-offset-2"
            aria-label="前月"
            title="前月"
          >
            <Image src="/controls/month-chevron-aged-paper-bold.png" alt="" width={1254} height={1254} sizes="(max-width: 639px) 19.58px, (max-width: 1023px) 17.95px, (orientation: portrait) 17.95px, 26.93px" className="pointer-events-none h-[61.2%] w-[61.2%] select-none object-contain" />
          </button>
          <div className="journal-month-label flex items-center">
            <Image src="/decorations/month-gold-filigree-bold.png" alt="" width={1953} height={805} sizes="(max-width: 1023px) 39px, (orientation: portrait) 39px, 54px" className="pointer-events-none h-auto w-[54px] shrink-0 select-none journal-compact:w-[39px]" />
            <div className="flex items-baseline px-1 text-text-main">
              <label className="sr-only" htmlFor="calendar-year">年を選択</label>
              <select
                id="calendar-year"
                value={year}
                onChange={(e) => onChangeMonth(Number(e.target.value), month)}
                className="w-[4.4ch] cursor-pointer appearance-none bg-transparent font-noto text-[28.8px] font-bold leading-none tracking-normal outline-none"
              >
                {years.map((optionYear) => <option key={optionYear} value={optionYear} className="font-noto text-[12px]">{optionYear}</option>)}
              </select>
              <span className="text-[23.4px] font-bold">年</span>
              <label className="sr-only" htmlFor="calendar-month">月を選択</label>
              <select
                id="calendar-month"
                value={month}
                onChange={(e) => onChangeMonth(year, Number(e.target.value))}
                className="ml-1 w-[2.3ch] cursor-pointer appearance-none bg-transparent text-right font-noto text-[28.8px] font-bold leading-none tracking-normal outline-none"
              >
                {Array.from({ length: 12 }, (_, optionMonth) => (
                  <option key={optionMonth} value={optionMonth} className="font-noto text-[12px]">{optionMonth + 1}</option>
                ))}
              </select>
              <span className="ml-1 text-[23.4px] font-bold">月</span>
            </div>
            <Image src="/decorations/month-gold-filigree-bold.png" alt="" width={1953} height={805} sizes="(max-width: 1023px) 39px, (orientation: portrait) 39px, 54px" className="pointer-events-none h-auto w-[54px] shrink-0 -scale-x-100 select-none journal-compact:w-[39px]" />
          </div>
          <button
            type="button"
            onClick={onNextMonth}
            className="journal-month-button flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-accent focus-visible:ring-offset-2"
            aria-label="次月"
            title="次月"
          >
            <Image src="/controls/month-chevron-aged-paper-bold.png" alt="" width={1254} height={1254} sizes="(max-width: 639px) 19.58px, (max-width: 1023px) 17.95px, (orientation: portrait) 17.95px, 26.93px" className="journal-month-icon-next pointer-events-none h-[61.2%] w-[61.2%] select-none object-contain" />
          </button>
        </div>
        <div className="journal-today shrink-0">
          <button
            type="button"
            onClick={onToday}
            className="flex h-12 w-[88px] items-center justify-center rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-accent focus-visible:ring-offset-2 journal-compact:justify-end"
            aria-label="今日に戻る"
            title="今日に戻る"
          >
            <Image src="/controls/today-en-floral-paper.png" alt="" width={1774} height={887} sizes="(max-width: 1023px) 70px, (orientation: portrait) 70px, 88px" className="pointer-events-none h-auto w-[88px] select-none object-contain journal-compact:w-4/5" />
          </button>
        </div>
      </div>

      {/* カレンダー本体 */}
      <div className="journal-calendar-frame">
        <div className="journal-calendar-corners" aria-hidden="true" />
      <div className="journal-calendar-grid overflow-hidden rounded-3xl bg-white">
        {/* 曜日ヘッダー */}
        <div className="grid grid-cols-7 border-b border-[#d8d0b4] bg-gradient-to-r from-[#e7ece4] via-[#f1f0e5] to-[#e7ece4] py-1 text-center text-[12.8px] leading-5 font-bold text-[#586b5a]">
          {orderedWeekdays.map((day) => (
            <div key={day} className={day === '日' ? 'text-sun' : day === '土' ? 'text-[#b77c71]' : undefined}>
              {day}
            </div>
          ))}
        </div>

        {/* 日付グリッド */}
        <div className="relative grid grid-cols-7">
          {/* 前月セル */}
          {prevDays.map((prevDay, i) => (
            <div
              key={`prev-${i}`}
              className="min-h-16 border-r border-b border-[#eee9dc] bg-[#f8f7f1] p-1.5 opacity-60 last:border-r-0"
            >
              <span className="journal-date-number inline-block tabular-nums text-[16px] font-bold text-text-light">{prevDay}</span>
            </div>
          ))}

          {/* 当月セル */}
          {currentMonthDays.map((item, idx) => {
            const isRightEdge = (prevDays.length + idx + 1) % 7 === 0;
            const { laneCount } = weeks[Math.floor((firstDay + idx) / 7)];
            const hasJournal = journalDates?.has(item.dateKey);
            const visibleEvents = item.dayEvents.slice(0, 3);

            return (
              <div
                key={item.dateKey}
                onClick={(event) => handleDateClick(event, item.dateKey)}
                onDoubleClick={() => handleDateDoubleClick(item.dateKey)}
                className={`relative flex min-h-16 cursor-pointer select-none flex-col border-b border-[#eee9dc] p-0.5 transition-all ${
                  !isRightEdge ? 'border-r border-[#eee9dc]' : ''
                } ${
                  item.isSelected
                    ? 'bg-[#f0f3ec] ring-2 ring-[#9aa88e] ring-inset'
                    : item.isToday
                    ? 'bg-[#f8f7ef]'
                    : 'hover:bg-[#f7f8f2]'
                }`}
              >
                <div className="journal-date-header flex flex-shrink-0 items-center justify-between">
                  <button
                    type="button"
                    aria-label={`${item.dateKey} の日記と予定を表示${hasJournal ? '（日記あり）' : ''}`}
                    aria-pressed={item.isSelected}
                    aria-controls="daily-journal"
                    aria-haspopup="dialog"
                    className={`journal-date-button min-h-7 min-w-7 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#657c66] tabular-nums text-[16px] font-bold inline-flex items-center justify-center ${
                      item.isToday
                        ? 'h-7 w-7 rounded-full border border-[#c3b779] bg-[#657c66] text-white shadow-[0_2px_6px_rgba(83,107,88,0.24)]'
                        : item.holidayName || item.dayOfWeek === 0
                        ? 'text-sun'
                        : item.dayOfWeek === 6
                        ? 'text-sat'
                        : 'text-text-main'
                    }`}
                  >
                    <span className="journal-date-number">{item.day}</span>
                  </button>
                  {visibleEvents.map((event) => event.icon_key && (
                    <span key={event.id} className="journal-date-icon hidden h-4 w-4 min-w-0 items-center justify-center journal-compact:flex" aria-hidden="true">
                      <HandDrawnSvg iconKey={event.icon_key} className="h-full w-full" />
                    </span>
                  ))}
                  {hasJournal && (
                    <Image src="/decorations/journal-leaf-bookmark.png" alt="" title="日記あり"
                      width={18} height={18} className="journal-date-bookmark mr-1 h-[14px] w-[14px] sm:h-[18px] sm:w-[18px]" />
                  )}
                </div>

                {laneCount > 0 && <div aria-hidden="true" style={{ height: laneCount * 18 }} className="shrink-0" />}

                {item.holidayName && (
                  <div className="truncate px-0.5 text-[9px] font-bold leading-tight text-sun md:text-[10px]" title={item.holidayName}>
                    {item.holidayName}
                  </div>
                )}

                {/* 日付の下に予定を最大3件表示 */}
                <div className="flex min-w-0 flex-col gap-0 overflow-hidden">
                  {visibleEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(click) => handleEventClick(click, ev, item.dateKey)}
                      onDoubleClick={(click) => handleEventDoubleClick(click, ev)}
                      aria-label={ev.title || '予定'}
                      aria-haspopup="dialog"
                      title={ev.title || '予定'}
                      className="flex h-[30px] w-full min-w-0 flex-shrink-0 items-center gap-0 overflow-visible px-0.5 text-left journal-compact:h-auto journal-compact:px-0"
                    >
                      {ev.icon_key && <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center journal-compact:hidden">
                        <HandDrawnSvg iconKey={ev.icon_key} className="h-full w-full" />
                      </span>}
                      <span className={`flex h-[26px] min-w-0 items-center truncate rounded px-1 font-zen text-[8px] font-bold leading-tight journal-compact:h-auto journal-compact:px-0 journal-compact:text-[10px] md:text-[10px] md:journal-compact:text-[12px] ${
                        ev.importance === 'important'
                          ? 'bg-[#536b58] text-white hover:bg-[#455b49]'
                          : ev.importance === 'slight'
                          ? 'border border-[#a9b9aa] bg-[#e5ede5] text-[#4e6252] hover:bg-[#dce7dc]'
                          : 'hover:bg-pink-soft'
                      }`}>
                        {ev.title || '予定'}
                      </span>
                    </button>
                  ))}

                  {item.dayEvents.length > 3 && (
                    <div className="truncate px-1 font-zen text-[9px] font-bold leading-tight text-pink-accent journal-compact:px-0 journal-compact:text-[11px] md:text-[10px] md:journal-compact:text-[12px]">
                      +他{item.dayEvents.length - 3}件
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* 翌月セル: 最終週の残りを埋める */}
          {Array.from({ length: nextDayCount }, (_, i) => i + 1).map((nextDay, i) => (
            <div
              key={`next-${i}`}
              className={`min-h-16 border-b border-[#eee9dc] bg-[#f8f7f1] p-1.5 opacity-60 ${
                (firstDay + lastDate + i + 1) % 7 !== 0 ? 'border-r border-[#eee9dc]' : ''
              }`}
            >
              <span className="journal-date-number inline-block tabular-nums text-[16px] font-bold text-text-light">{nextDay}</span>
            </div>
          ))}

          {weeks.flatMap(({ bands }, week) => bands.map(({ event, lane, startColumn, endColumn, visibleStart, visibleEnd }) => (
            <button
              key={`${week}-${event.id}`}
              type="button"
              onClick={(click) => handleEventClick(click, event, visibleStart)}
              onDoubleClick={(click) => handleEventDoubleClick(click, event)}
              aria-label={`${event.title || '予定'}、${event.date}から${event.end_date}まで`}
              aria-haspopup="dialog"
              title={`${event.title || '予定'}（${event.date}〜${event.end_date}）`}
              style={{ gridRow: `${week + 1} / ${week + 2}`, gridColumn: `${startColumn} / ${endColumn + 1}`, marginTop: lane * 18 }}
              className={`journal-event-band absolute inset-x-0.5 z-10 h-4 truncate px-1 text-left text-[11px] font-bold leading-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#944e52] ${
                event.date === visibleStart ? 'rounded-l' : ''
              } ${
                event.end_date === visibleEnd ? 'rounded-r' : ''
              } ${
                event.importance === 'important' ? 'bg-[#944e52] text-white' : 'bg-[#e4a494] text-[#512831]'
              }`}
            >
              {event.title || '予定'}
            </button>
          )))}
        </div>
      </div>
      </div>
    </section>
  );
};
