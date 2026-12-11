'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CalendarEvent, IconItem } from '@/types/database';
import { HandDrawnSvg } from './HandDrawnSvg';
import { X } from 'lucide-react';

interface EventEditModalProps {
  event: CalendarEvent | null;
  isOpen?: boolean;
  initialDate?: string;
  initialIconKey?: string;
  isDuplicate?: boolean;
  icons: IconItem[];
  onClose: () => void;
  onSave: (event: CalendarEvent, updates: EventUpdates) => Promise<void>;
  onCreate?: (updates: EventUpdates) => Promise<void>;
}

export type EventUpdates = Pick<CalendarEvent, 'date' | 'end_date' | 'title' | 'icon_key' | 'start_time' | 'end_time' | 'location' | 'memo' | 'importance' | 'countdown_enabled'>;

function parseTimeInput(value: string): string | null {
  const time = value.normalize('NFKC').trim();
  if (!time) return '';
  if (!/^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time)) return null;
  return time.padStart(5, '0');
}

function EventTimeInput({ label, placeholder, value, onChange, disabled = false, invalid }: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid: boolean;
}) {
  const minuteRef = useRef<HTMLInputElement>(null);
  const [hour, minute = ''] = value.normalize('NFKC').split(':');
  const updateTime = (nextHour: string, nextMinute: string) => {
    onChange(nextHour || nextMinute ? `${nextHour}:${nextMinute}` : '');
  };
  const fieldClass = `rounded-xl border bg-bg-soft px-3 py-2 text-sm text-text-main ${invalid ? 'border-red-500' : 'border-card-border'}`;
  const segmentClass = 'w-[2ch] bg-transparent tabular-nums focus-visible:outline-[#657c66]';

  return (
    <>
      <input
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={invalid}
        className={`${fieldClass} min-w-0 flex-1 disabled:cursor-not-allowed disabled:opacity-40 landscape:hidden`}
      />
      <div className={`${fieldClass} hidden min-w-0 flex-1 items-center landscape:flex ${disabled ? 'opacity-40' : ''}`}>
        <input
          aria-label={`${label}の時`}
          placeholder="時"
          inputMode="numeric"
          value={hour}
          disabled={disabled}
          aria-invalid={invalid}
          className={`${segmentClass} text-right`}
          onChange={(event) => {
            const digits = event.target.value.normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 2);
            updateTime(digits, minute);
            if (digits.length === 2 && Number(digits) <= 23) {
              minuteRef.current?.focus();
              minuteRef.current?.select();
            }
          }}
        />
        <span aria-hidden="true">:</span>
        <input
          ref={minuteRef}
          aria-label={`${label}の分`}
          placeholder="分"
          inputMode="numeric"
          value={minute}
          disabled={disabled}
          aria-invalid={invalid}
          className={`${segmentClass} text-center`}
          onChange={(event) => {
            const digits = event.target.value.normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 2);
            updateTime(hour, digits);
          }}
        />
      </div>
    </>
  );
}

export const EventEditModal: React.FC<EventEditModalProps> = ({ event, isOpen = false, initialDate = '', initialIconKey, isDuplicate = false, icons, onClose, onSave, onCreate }) => {
  const [date, setDate] = useState('');
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDate, setEndDate] = useState('');
  const [title, setTitle] = useState('');
  const [iconKey, setIconKey] = useState('cat');
  const [startTime, setStartTime] = useState('');
  const [hasEndTime, setHasEndTime] = useState(false);
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [memo, setMemo] = useState('');
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const [importance, setImportance] = useState<CalendarEvent['importance']>('normal');
  const [countdownEnabled, setCountdownEnabled] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (event) {
      setDate(event.date);
      setHasEndDate(Boolean(event.end_date));
      setEndDate(event.end_date ?? '');
      setTitle(event.title);
      setIconKey(event.icon_key);
      setStartTime(event.start_time?.slice(0, 5) ?? '');
      setHasEndTime(Boolean(event.end_time));
      setEndTime(event.end_time?.slice(0, 5) ?? '');
      setLocation(event.location ?? '');
      setMemo(event.memo ?? '');
      setImportance(event.importance ?? 'normal');
      setCountdownEnabled(event.countdown_enabled ?? false);
    } else if (isOpen) {
      setDate(initialDate);
      setHasEndDate(false);
      setEndDate('');
      setTitle('');
      setIconKey(initialIconKey || icons[0]?.key || 'cat');
      setStartTime('');
      setHasEndTime(false);
      setEndTime('');
      setLocation('');
      setMemo('');
      setImportance('normal');
      setCountdownEnabled(false);
      setSaving(false);
    }
  }, [event, isOpen, initialDate, initialIconKey, icons]);

  const showModal = Boolean(event) || isOpen;

  useLayoutEffect(() => {
    const textarea = memoRef.current;
    if (!textarea) return;

    const resizeMemo = () => {
      const scrollTop = textarea.scrollTop;
      textarea.style.height = 'auto';
      const borderHeight = textarea.offsetHeight - textarea.clientHeight;
      textarea.style.height = `${textarea.scrollHeight + borderHeight}px`;
      textarea.scrollTop = scrollTop;
    };

    resizeMemo();
    let width = textarea.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.offsetWidth === width) return;
      width = textarea.offsetWidth;
      resizeMemo();
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [memo, showModal]);

  if (!showModal) return null;

  const invalidEndDate = hasEndDate && Boolean(endDate && endDate < date);
  const parsedStartTime = parseTimeInput(startTime);
  const parsedEndTime = hasEndTime ? parseTimeInput(endTime) : '';
  const invalidTime = parsedStartTime === null || parsedEndTime === null;

  const handleSave = async () => {
    if (!date || invalidEndDate || invalidTime) return;
    setSaving(true);
    try {
      const updates: EventUpdates = {
        date,
        end_date: hasEndDate && endDate > date ? endDate : null,
        title: title.trim() || '予定',
        icon_key: iconKey,
        start_time: parsedStartTime || null,
        end_time: parsedEndTime || null,
        location: location.trim() || null,
        memo: memo.trim() || null,
        importance,
        countdown_enabled: countdownEnabled,
      };
      if (event) await onSave(event, updates);
      else if (onCreate) await onCreate(updates);
      else throw new Error('新規予定の保存処理が設定されていません。');
      onClose();
    } catch (error) {
      const reason = error instanceof Error ? error.message : '原因を確認できませんでした。';
      alert(`予定を保存できませんでした。入力内容は消えていません。\n\n理由: ${reason}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5c4d49]/35 p-4 backdrop-blur-[3px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="event-edit-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-card-border bg-white p-4 text-text-main shadow-soft sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="event-edit-title" className="text-lg font-bold text-pink-accent">{isDuplicate ? '予定を複製' : event ? '予定を編集' : '予定を追加'}</h2>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-full p-1 text-text-muted hover:bg-pink-soft"><X className="h-5 w-5" /></button>
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <label htmlFor="edit-event-title" className="text-xs font-bold text-text-muted">予定</label>
          <input id="edit-event-title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm outline-none focus:border-pink-accent" />
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <label htmlFor="edit-event-date" className="text-xs font-bold text-text-muted">開始日</label>
          <input id="edit-event-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal text-text-main outline-none focus:border-pink-accent" />
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <label className="flex items-center gap-1 text-xs font-bold text-text-muted">
            <input
              type="checkbox"
              checked={hasEndDate}
              onChange={(e) => {
                setHasEndDate(e.target.checked);
                if (!e.target.checked) setEndDate('');
              }}
              className="accent-pink-500"
            />
            終了日
          </label>
          <input aria-label="終了日" type="date" disabled={!hasEndDate} min={date || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={invalidEndDate} aria-describedby={invalidEndDate ? 'edit-event-date-error' : undefined} className="w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal text-text-main outline-none focus:border-pink-accent disabled:cursor-not-allowed disabled:opacity-40" />
          {invalidEndDate && <p id="edit-event-date-error" className="col-start-2 text-xs text-sun">終了日は開始日以降を選んでください。</p>}
        </div>

        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-2">
          <p className="pt-2 text-xs font-bold text-text-muted">アイコン</p>
          <div className="grid max-h-[6.25rem] grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] auto-rows-[3rem] gap-0.5 overflow-y-auto p-0">
            <button type="button" aria-label="アイコンなし" aria-pressed={!iconKey} onClick={() => setIconKey('')} className={`h-12 w-12 justify-self-center rounded-lg border text-[11px] font-bold transition-all ${!iconKey ? 'border-pink-accent bg-pink-soft text-pink-accent' : 'border-card-border bg-bg-soft text-text-muted hover:border-pink-border hover:bg-pink-soft/50'}`}>なし</button>
            {icons.map((icon) => <button type="button" key={icon.key} title={icon.label} aria-label={icon.label} aria-pressed={iconKey === icon.key} onClick={() => setIconKey(icon.key)} className={`h-12 w-12 justify-self-center rounded-lg border p-0.5 transition-all ${iconKey === icon.key ? 'border-pink-accent bg-pink-soft' : 'border-card-border bg-bg-soft hover:border-pink-border hover:bg-pink-soft/50'}`}><div className="flex aspect-square w-full items-center justify-center"><HandDrawnSvg iconKey={icon.key} className="h-full w-full" /></div></button>)}
          </div>
        </div>

        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <span className="text-xs font-bold text-text-muted">時間</span>
          <div className="flex min-w-0 items-center gap-2">
            <EventTimeInput label="開始時間" placeholder="09:30" value={startTime} onChange={setStartTime} invalid={parsedStartTime === null} />
            <label className="flex shrink-0 items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={hasEndTime} onChange={(e) => { setHasEndTime(e.target.checked); if (!e.target.checked) setEndTime(''); }} className="accent-pink-500" />終了</label>
            <EventTimeInput label="終了時間" placeholder="17:00" value={endTime} onChange={setEndTime} disabled={!hasEndTime} invalid={parsedEndTime === null} />
          </div>
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <label htmlFor="edit-event-location" className="text-xs font-bold text-text-muted">場所</label>
          <input id="edit-event-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="場所を入力" className="w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal text-text-main outline-none focus:border-pink-accent" />
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <label htmlFor="edit-event-importance" className="text-xs font-bold text-text-muted">重要度</label>
          <select id="edit-event-importance" value={importance} onChange={(e) => setImportance(e.target.value as CalendarEvent['importance'])} className="w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal text-text-main outline-none focus:border-pink-accent"><option value="normal">〇 標準</option><option value="slight">◎ やや重要</option><option value="important">◉ 重要</option></select>
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <span className="text-xs font-bold text-text-muted">カウント</span>
          <label className="flex items-center gap-2 text-sm text-text-main"><input type="checkbox" checked={countdownEnabled} onChange={(e) => setCountdownEnabled(e.target.checked)} className="accent-pink-500" />あと何日か表示する</label>
        </div>
        <div className="mb-2.5 grid grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-2">
          <label htmlFor="edit-event-memo" className="pt-2 text-xs font-bold text-text-muted">メモ</label>
          <textarea
            ref={memoRef}
            id="edit-event-memo"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={2}
            placeholder="予定のメモ"
            className="max-h-[calc(6.25rem+1rem+2px)] w-full resize-none overflow-y-auto rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal leading-5 text-text-main outline-none focus:border-pink-accent"
          />
        </div>
        <div className="mt-3 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-xl bg-[#f2e7e4] px-4 py-2 text-xs font-bold text-text-muted">キャンセル</button><button type="button" disabled={saving || !date || invalidEndDate || invalidTime} onClick={handleSave} className="rounded-xl bg-pink-accent px-5 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? '保存中...' : '保存'}</button></div>
      </div>
    </div>
  );
};
