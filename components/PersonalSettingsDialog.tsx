'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Calendar } from '@/types/database';
import { calendarLabel } from '@/lib/calendarLabels';
import { createClient } from '@/lib/supabase/client';

interface PersonalSettingsDialogProps {
  userId: string;
  calendars: Calendar[];
  profileName: string | null;
  onProfileNameSaved: (name: string) => void;
  weekStartsOn: 0 | 1;
  onSaveWeekStart: (day: 0 | 1) => void;
  defaultCalendarId: string;
  onSaveDefaultCalendar: (calendarId: string) => Promise<void>;
  onClose: () => void;
}

export function PersonalSettingsDialog({
  userId,
  calendars,
  profileName,
  onProfileNameSaved,
  weekStartsOn,
  onSaveWeekStart,
  defaultCalendarId,
  onSaveDefaultCalendar,
  onClose,
}: PersonalSettingsDialogProps) {
  const supabase = createClient();
  const profileDialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(profileName ?? '');
  const [weekStartDraft, setWeekStartDraft] = useState(weekStartsOn);
  const [preferredCalendarId, setPreferredCalendarId] = useState(defaultCalendarId);
  const nameChanged = name.trim() !== (profileName ?? '');
  const weekStartChanged = weekStartDraft !== weekStartsOn;
  const defaultCalendarChanged = preferredCalendarId !== defaultCalendarId
    && calendars.some((calendar) => calendar.id === preferredCalendarId);
  const canSavePersonalSettings = (nameChanged || weekStartChanged || defaultCalendarChanged)
    && (!nameChanged || !!name.trim());
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    const dialog = profileDialog.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function savePersonalSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = name.trim();
    if (!userId || !canSavePersonalSettings || saving) return;
    setSaving(true);
    setProfileError('');
    let errorMessage = '表示名を保存できませんでした。もう一度お試しください。';
    try {
      if (nameChanged) {
        const { data, error } = await supabase.from('profiles')
          .update({ display_name: displayName }).eq('id', userId)
          .select('display_name').single();
        if (error || !data) throw error;
        onProfileNameSaved(data.display_name);
      }
      if (weekStartChanged) {
        errorMessage = '週の始まりを保存できませんでした。ブラウザーの設定をご確認ください。';
        onSaveWeekStart(weekStartDraft);
      }
      if (defaultCalendarChanged) {
        errorMessage = '最初に表示するカレンダーを保存できませんでした。もう一度お試しください。';
        await onSaveDefaultCalendar(preferredCalendarId);
      }
      profileDialog.current?.close();
    } catch {
      setProfileError(errorMessage);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={profileDialog}
      onClose={onClose}
      aria-labelledby="profile-title"
      onCancel={(event) => { if (saving) event.preventDefault(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-5 text-text-main shadow-soft backdrop:bg-[#5c4d49]/45"
    >
      <h2 id="profile-title" className="mb-4 text-lg font-bold">個人設定</h2>
      <form onSubmit={savePersonalSettings} aria-busy={saving}>
        <label htmlFor="profile-display-name" className="block text-sm font-bold">表示名</label>
        <input
          id="profile-display-name"
          className="mt-1 w-full rounded-xl border border-card-border px-3 py-2 text-sm"
          value={name}
          onChange={(event) => { setName(event.target.value); setProfileError(''); }}
          disabled={saving}
        />
        <label htmlFor="personal-week-start" className="mt-4 block text-sm font-bold">週の始まり</label>
        <select
          id="personal-week-start"
          className="mt-1 w-full rounded-xl border border-card-border bg-white px-3 py-2 text-sm"
          value={weekStartDraft}
          onChange={(event) => { setWeekStartDraft(event.target.value === '0' ? 0 : 1); setProfileError(''); }}
          disabled={saving}
        >
          <option value={0}>日曜はじまり</option>
          <option value={1}>月曜はじまり</option>
        </select>
        <label htmlFor="personal-default-calendar" className="mt-4 block text-sm font-bold">最初に表示するカレンダー</label>
        <select
          id="personal-default-calendar"
          className="mt-1 w-full rounded-xl border border-card-border bg-white px-3 py-2 text-sm"
          value={preferredCalendarId}
          onChange={(event) => { setPreferredCalendarId(event.target.value); setProfileError(''); }}
          disabled={saving || calendars.length === 0}
          aria-describedby="personal-default-calendar-help"
        >
          {calendars.map((calendar) => (
            <option key={calendar.id} value={calendar.id}>{calendarLabel(calendar, calendars)}</option>
          ))}
        </select>
        <p id="personal-default-calendar-help" className="mt-2 text-xs text-text-muted">
          {calendars.length ? '次にアプリを開いたときに反映されます。' : '参加中のカレンダーがありません。'}
        </p>
        {profileError && <p role="alert" className="mt-2 text-sm text-red-700">{profileError}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => profileDialog.current?.close()} disabled={saving}
            className="rounded-full border border-card-border px-4 py-2 text-sm">キャンセル</button>
          <button type="submit" disabled={saving || !canSavePersonalSettings}
            className="rounded-full bg-[#536b58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
