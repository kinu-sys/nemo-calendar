'use client';

import React from 'react';
import { CalendarEvent, IconItem } from '@/types/database';
import { HandDrawnSvg } from './HandDrawnSvg';
import { Plus, Trash2, CalendarDays, Sparkles, MapPin, Copy } from 'lucide-react';

interface SidePanelProps {
  selectedDateStr: string;
  dayEvents: CalendarEvent[];
  countdownEvents: CalendarEvent[];
  onSelectCountdownDate: (date: string) => void;
  quickIcons: IconItem[];
  onOpenAddModal: (iconKey?: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onOpenIconManager: () => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDuplicateEvent: (event: CalendarEvent) => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  selectedDateStr,
  dayEvents,
  countdownEvents,
  onSelectCountdownDate,
  quickIcons,
  onOpenAddModal,
  onDeleteEvent,
  onOpenIconManager,
  onEditEvent,
  onDuplicateEvent,
}) => {
  const daysUntil = (date: string) => {
    const [year, month, day] = date.split('-').map(Number);
    const [todayYear, todayMonth, todayDay] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date()).split('-').map(Number);
    return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(todayYear, todayMonth - 1, todayDay)) / 86400000);
  };

  return (
    <aside className="journal-sidebar flex min-w-0 flex-col gap-2">
      {/* 選択日の予定カード */}
      <DaySchedule
        selectedDateStr={selectedDateStr}
        dayEvents={dayEvents}
        onOpenAddModal={onOpenAddModal}
        onDeleteEvent={onDeleteEvent}
        onEditEvent={onEditEvent}
        onDuplicateEvent={onDuplicateEvent}
      />

      {/* よく使うアイコン */}
      <div className="journal-registered-icons bg-white rounded-3xl border border-card-border shadow-soft">
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-1 text-xs font-bold text-text-muted">
            <Sparkles className="w-3.5 h-3.5 text-pink-accent" />
            <span>登録アイコン</span>
          </div>
          <button
            onClick={onOpenIconManager}
            className="text-[11px] font-bold text-pink-accent hover:underline"
          >
            編集
          </button>
        </div>

        <div className="grid grid-cols-6 max-h-[112px] overflow-y-auto overscroll-contain portrait:grid-cols-8">
          {quickIcons.map((item) => (
            <button
              key={item.key}
              onClick={() => onOpenAddModal(item.key)}
              className="min-w-0 aspect-square max-h-[52px] bg-bg-soft hover:bg-pink-soft border border-card-border hover:border-pink-border rounded-2xl p-px flex items-center justify-center transition-all hover:-translate-y-0.5 hover:shadow-subtle group"
            >
              <div className="h-full max-w-full aspect-square flex items-center justify-center group-hover:scale-105 transition-transform">
                <HandDrawnSvg iconKey={item.key} className="w-full h-full" />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="journal-countdown rounded-3xl border border-card-border bg-white p-3 shadow-soft">
        <div className="mb-2 flex items-center gap-1 text-xs font-bold text-text-muted">
          <CalendarDays className="h-3.5 w-3.5 text-pink-accent" />
          <span id="countdown-heading">カウントダウン</span>
        </div>
        <div
          className="journal-countdown-list"
          role="region"
          aria-labelledby="countdown-heading"
          tabIndex={countdownEvents.length > 5 ? 0 : undefined}
        >
          {countdownEvents.length === 0 ? (
            <p className="self-center text-center text-[11px] text-text-light">設定した予定はありません</p>
          ) : (
            countdownEvents.map((event) => {
              const days = daysUntil(event.date);
              return <button
                key={event.id}
                type="button"
                onClick={() => onSelectCountdownDate(event.date)}
                aria-label={`${event.title}、${event.date}の予定を表示（あと${days}日）`}
                aria-haspopup="dialog"
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-pink-border bg-[#fffaf9] px-2 py-1.5 text-left hover:bg-pink-soft focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#a94f45]"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {event.icon_key && <HandDrawnSvg iconKey={event.icon_key} className="h-5 w-5 shrink-0" />}
                  <span className="min-w-0 truncate text-xs text-text-main">{event.title}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-pink-accent">{days === 0 ? 'あと0日' : `あと${days}日`}</span>
              </button>;
            })
          )}
        </div>
      </div>

    </aside>
  );
};

export const DaySchedule: React.FC<Pick<SidePanelProps,
  'selectedDateStr' | 'dayEvents' | 'onOpenAddModal' | 'onDeleteEvent' | 'onEditEvent' | 'onDuplicateEvent'
>> = ({ selectedDateStr, dayEvents, onOpenAddModal, onDeleteEvent, onEditEvent, onDuplicateEvent }) => {
  // 日付の表示文字列を整形 (例: 10月30日(金))
  const formatHeaderDate = (str: string) => {
    const parts = str.split('-');
    if (parts.length !== 3) return '選択した日';
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
    const dayOfWeek = dayNames[d.getDay()];
    return `${parseInt(parts[1], 10)}月${parseInt(parts[2], 10)}日(${dayOfWeek})の予定`;
  };

  return (
    <div className="bg-white rounded-3xl border border-card-border shadow-soft p-4">
      <div className="flex justify-between items-center pb-2.5 mb-3 border-b border-dashed border-card-border">
        <div className="flex items-center gap-1.5 text-sm font-bold text-text-main">
          <CalendarDays className="w-4 h-4 text-pink-accent" />
          <span>{formatHeaderDate(selectedDateStr)}</span>
        </div>
        <button
          onClick={() => onOpenAddModal()}
          className="bg-pink-accent hover:bg-pink-hover active:scale-95 text-white font-bold px-3 py-1.5 rounded-full text-xs shadow-pink transition-all flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>予定を追加</span>
        </button>
      </div>

      {/* 予定一覧 */}
      <div className="space-y-2 min-h-[70px]">
        {dayEvents.length === 0 ? (
          <div className="text-center py-5 text-text-muted text-xs">
            <div>予定はまだありません ☕</div>
            <div className="mt-1 text-[11px] text-text-light">
              「+ 予定を追加」やアイコンから登録できます
            </div>
          </div>
        ) : (
          dayEvents.map((ev) => {
            return (
              <div
                key={ev.id}
                className="w-full rounded-xl border border-pink-border bg-[#fffaf9] p-2 text-left text-[11px]"
              >
                <div className="flex items-start gap-1.5">
                  {ev.icon_key ? <HandDrawnSvg iconKey={ev.icon_key} className="h-9 w-9 flex-shrink-0" /> : <CalendarDays className="h-6 w-6 flex-shrink-0 text-pink-accent" />}
                  <div className="min-w-0 flex-1">
                    <div className="whitespace-pre-wrap [overflow-wrap:anywhere] text-[13px] font-bold text-text-main">{ev.title}</div>
                    {ev.end_date && ev.end_date > ev.date && <div className="mt-0.5 text-text-muted">{ev.date} 〜 {ev.end_date}</div>}
                    <div className="mt-0.5 text-text-muted">{ev.start_time ? `${ev.start_time.slice(0, 5)}${ev.end_time ? `〜${ev.end_time.slice(0, 5)}` : '〜'}` : '時間未設定'}</div>
                    {ev.location && (
                      <div className="mt-0.5 flex gap-1.5 text-text-muted">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{ev.location}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button type="button" onClick={() => onEditEvent(ev)} className="rounded-md border border-pink-border bg-pink-soft px-2 py-1 text-xs font-bold text-[#a94f45]">編集</button>
                    <button type="button" onClick={() => onDuplicateEvent(ev)} className="flex items-center justify-center gap-1 rounded-md border border-[#e5d3ce] bg-[#f2e7e4] px-2 py-1 text-xs font-bold text-text-main" aria-label={`${ev.title}を複製`}>
                      <Copy className="h-3 w-3" />複製
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    className="shrink-0 self-center rounded-md p-1 text-text-muted transition-all hover:bg-red-50 hover:text-sun"
                    title="削除"
                    aria-label={`${ev.title}を削除`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {ev.memo && <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-text-muted">{ev.memo}</p>}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
