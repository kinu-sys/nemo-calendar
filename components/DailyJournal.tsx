'use client';

import Image from 'next/image';
import { LockKeyhole, Users } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createClient } from '@/lib/supabase/client';
import { calendarLabel } from '@/lib/calendarLabels';
import type { Calendar } from '@/types/database';

const MAX_LENGTH = 150;
const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric', day: 'numeric', weekday: 'short', year: 'numeric', timeZone: 'UTC',
});

type JournalProps = {
  userId: string;
  authorName: string;
  date: string;
  calendar: Calendar;
  calendars: Calendar[];
  onSaved: () => void;
};
type JournalDraft = { body: string; calendarId: string | null };

export function DailyJournal({ date, ...props }: JournalProps) {
  const drafts = useRef(new Map<string, JournalDraft>()).current;
  const pending = useRef(new Map<string, Promise<void>>()).current;

  return <JournalPage key={date} {...props} {...{ date, drafts, pending }} />;
}

function JournalPage({ userId, authorName, date, calendar, calendars, onSaved, drafts, pending }: JournalProps & {
  drafts: Map<string, JournalDraft>;
  pending: Map<string, Promise<void>>;
}) {
  const supabase = createClient();
  const visibilityKey = `daily-journal:last-visibility:${userId}`;
  const [saved, setSaved] = useState<JournalDraft | null>(null);
  const [draft, setDraft] = useState<JournalDraft>({ body: '', calendarId: null });
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const body = draft.body.trim();
  const length = Array.from(draft.body).length;
  const tooLong = length > MAX_LENGTH;
  const changed = body !== saved?.body || draft.calendarId !== saved?.calendarId;
  const canSave = saved !== null && !saving && !!body && !tooLong && changed;

  useEffect(() => {
    let active = true;

    async function load() {
      await pending.get(date);
      if (!active) return;
      const { data, error } = await supabase.from('daily_journal')
        .select('body, shared_calendar_id').eq('user_id', userId).eq('entry_date', date).maybeSingle();
      if (!active) return;
      if (error) {
        setLoadFailed(true);
        return;
      }
      let calendarId = data?.shared_calendar_id ?? null;
      if (!data) {
        try {
          const lastCalendarId = window.localStorage.getItem(visibilityKey);
          calendarId = calendars.find(({ id }) => id === lastCalendarId)?.id ?? null;
        } catch {
          // Keep new entries private if browser storage is unavailable.
        }
      }
      const stored = { body: data?.body ?? '', calendarId };
      setSaved(stored);
      setDraft(drafts.get(date) ?? stored);
    }

    void load();
    return () => { active = false; };
  }, [attempt, calendars, date, drafts, pending, supabase, userId, visibilityKey]);

  function updateDraft(value: JournalDraft) {
    setDraft(value);
    if (value.body === saved?.body && value.calendarId === saved?.calendarId) drafts.delete(date);
    else drafts.set(date, value);
    setMessage('');
  }

  function changeVisibility(calendarId: string | null) {
    updateDraft({ ...draft, calendarId });
    try {
      window.localStorage.setItem(visibilityKey, calendarId ?? '');
    } catch {
      // Browser storage is optional and does not affect the current draft.
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || pending.has(date)) return;
    const entry = { body, calendarId: draft.calendarId };
    setSaving(true);
    setMessage('');

    async function write() {
      try {
        const { error } = await supabase.from('daily_journal')
          .upsert(
            { user_id: userId, entry_date: date, body, shared_calendar_id: entry.calendarId },
            { onConflict: 'user_id,entry_date' },
          );
        if (error) throw error;
        drafts.delete(date);
        setSaved(entry);
        setDraft(entry);
        setMessage('日記を保存しました');
        onSaved();
      } catch {
        setMessage('保存できませんでした。もう一度お試しください。');
      } finally {
        pending.delete(date);
        setSaving(false);
      }
    }

    pending.set(date, write());
  }

  const sharedCalendar = calendars.find(({ id }) => id === draft.calendarId);
  const placeholder = saved === null ? '日記を読み込み中…' : '心に残ったことを、ひとこと。';

  return (
    <section id="daily-journal" aria-labelledby="daily-journal-title" className="daily-journal">
      <header className="daily-journal-header">
        <h2 id="daily-journal-title" lang="en">Daily Journal</h2>
        <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
        {!loadFailed && (
          <div className="daily-journal-actions">
            <div className="daily-journal-feedback">
              <p className="daily-journal-status" role="status">{message || (saved && draft.calendarId !== saved.calendarId ? '公開範囲は保存すると反映されます' : '')}</p>
              <span id="daily-journal-count" className={tooLong ? 'text-red-800' : undefined}>
                {length} / {MAX_LENGTH}文字{tooLong && '（上限を超えています）'}
              </span>
            </div>
            <button type="submit" form="daily-journal-form" className="daily-journal-save" disabled={!canSave}>
              {saving ? '保存中…' : '日記を保存'}
            </button>
          </div>
        )}
        <Image src="/decorations/journal-quill-ornament.png" alt="" width={1774} height={887} sizes="(max-width: 380px) 37px, (max-width: 639px) 56px, 78px" className="daily-journal-art" />
      </header>
      {loadFailed ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p role="status">日記を読み込めませんでした。</p>
          <button type="button" className="daily-journal-save" onClick={() => {
            setLoadFailed(false);
            setAttempt((value) => value + 1);
          }}>再読み込み</button>
        </div>
      ) : (
        <form id="daily-journal-form" onSubmit={save} aria-busy={saved === null || saving}>
          <div className="daily-journal-paper flex items-start">
            <label htmlFor="daily-journal-body" className="max-w-[40%] break-words font-bold">
              {authorName}<span aria-hidden="true" className="whitespace-pre">{'： '}</span><span className="sr-only">の日記の本文</span>
            </label>
            <div className="relative min-h-[40px] min-w-0 flex-1">
              <div aria-hidden="true" className="invisible whitespace-pre-wrap break-words">
                {draft.body || placeholder}{' '}
              </div>
              <textarea
                id="daily-journal-body"
                className="absolute inset-0 h-full w-full resize-none overflow-hidden whitespace-pre-wrap break-words bg-transparent outline-none"
                rows={2}
                disabled={saved === null || saving}
                value={draft.body}
                placeholder={placeholder}
                aria-describedby="daily-journal-count"
                aria-invalid={tooLong}
                onChange={(event) => updateDraft({ ...draft, body: event.target.value })}
              />
            </div>
          </div>
        </form>
      )}
      <SharedJournalEntries key={calendar.id} calendarId={calendar.id} date={date} userId={userId} />
      <label className="daily-journal-visibility">
        {draft.calendarId ? <Users size={14} aria-hidden="true" /> : <LockKeyhole size={14} aria-hidden="true" />}
        <span className="shrink-0">公開範囲</span>
        <select
          className="min-h-6 min-w-0 max-w-full truncate rounded-md border border-card-border bg-white px-1 py-0 leading-4"
          disabled={saved === null || saving}
          value={draft.calendarId ?? ''}
          onChange={(event) => changeVisibility(event.target.value || null)}
        >
          <option value="">非公開</option>
          <option value={calendar.id}>共有する（{calendarLabel(calendar, calendars)}）</option>
          {draft.calendarId && draft.calendarId !== calendar.id && (
            <option value={draft.calendarId}>
              共有する（{sharedCalendar ? calendarLabel(sharedCalendar, calendars) : '別のカレンダー'}）
            </option>
          )}
        </select>
      </label>
    </section>
  );
}

function SharedJournalEntries({ calendarId, date, userId }: { calendarId: string; date: string; userId: string }) {
  const supabase = createClient();
  const [entries, setEntries] = useState<{ user_id: string; body: string; name: string }[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      const { data, error } = await supabase.from('daily_journal')
        .select('user_id, body').eq('shared_calendar_id', calendarId)
        .eq('entry_date', date).neq('user_id', userId).order('user_id')
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error) {
        setFailed(true);
        return;
      }
      if (data.length === 0) return;
      const { data: profiles, error: profileError } = await supabase.from('profiles')
        .select('id, display_name, email').in('id', data.map((entry) => entry.user_id))
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (profileError) {
        setFailed(true);
        return;
      }
      const names = new Map(profiles.map((profile) => [
        profile.id, profile.display_name?.trim() || profile.email?.split('@')[0],
      ]));
      setEntries(data.map((entry, index) => ({
        ...entry,
        name: names.get(entry.user_id) || `参加者 ${index + 1}`,
      })));
    }

    void load();
    return () => controller.abort();
  }, [attempt, calendarId, date, supabase, userId]);

  if (failed) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <p role="status">共有された日記を読み込めませんでした。</p>
        <button type="button" className="daily-journal-save" onClick={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }}>再読み込み</button>
      </div>
    );
  }
  return entries.map((entry) => (
    <article key={entry.user_id} className="mt-0.5">
      <p className="daily-journal-paper whitespace-pre-wrap break-words">
        <strong>{entry.name}：</strong>{' '}{entry.body}
      </p>
    </article>
  ));
}
