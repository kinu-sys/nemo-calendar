'use client';

import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import { Calendar } from '@/types/database';
import { X, Users, Plus, KeyRound, Copy, Check, UserRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { calendarLabel } from '@/lib/calendarLabels';

interface CalendarManagerModalProps {
  isOpen: boolean;
  calendars: Calendar[];
  currentCalendar: Calendar | null;
  defaultCalendarId: string;
  onSaveDefaultCalendar: (calendarId: string) => Promise<void>;
  onClose: () => void;
  onSelectCalendar: (cal: Calendar) => void;
  onCreateCalendar: (name: string, description: string) => Promise<void>;
  onRenameCalendar: (calendarId: string, name: string) => Promise<void>;
  onJoinCalendar: (code: string) => Promise<boolean>;
  userId?: string;
  profileName: string | null;
  onProfileNameSaved: (name: string) => void;
}

export const CalendarManagerModal: React.FC<CalendarManagerModalProps> = ({
  isOpen,
  calendars,
  currentCalendar,
  defaultCalendarId,
  onSaveDefaultCalendar,
  onClose,
  onSelectCalendar,
  onCreateCalendar,
  onRenameCalendar,
  onJoinCalendar,
  userId,
  profileName,
  onProfileNameSaved,
}) => {
  const supabase = createClient();
  const profileDialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const renameDialog = useRef<HTMLDialogElement>(null);
  const [renameTarget, setRenameTarget] = useState<Calendar | null>(null);
  const [calendarName, setCalendarName] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);
  const [renameError, setRenameError] = useState('');

  async function saveCalendarName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = calendarName.trim();
    if (!renameTarget || !trimmedName || trimmedName === renameTarget.name || renameSaving) return;

    setRenameSaving(true);
    setRenameError('');
    try {
      await onRenameCalendar(renameTarget.id, trimmedName);
      renameDialog.current?.close();
    } catch {
      setRenameError('カレンダー名を保存できませんでした。もう一度お試しください。');
    } finally {
      setRenameSaving(false);
    }
  }

  async function saveProfileName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = name.trim();
    if (!userId || !displayName || displayName === profileName || saving) return;
    setSaving(true);
    setProfileError('');
    try {
      const { data, error } = await supabase.from('profiles')
        .update({ display_name: displayName }).eq('id', userId)
        .select('display_name').single();
      if (error || !data) throw error;
      onProfileNameSaved(data.display_name);
      profileDialog.current?.close();
    } catch {
      setProfileError('表示名を保存できませんでした。もう一度お試しください。');
    } finally {
      setSaving(false);
    }
  }

  const [tab, setTab] = useState<'list' | 'create' | 'join' | 'settings'>('list');
  const [preferredCalendarId, setPreferredCalendarId] = useState('');
  const [settingsStatus, setSettingsStatus] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [members, setMembers] = useState<Array<{
    user_id: string;
    role: 'owner' | 'member';
    display_name: string | null;
    email: string | null;
  }>>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !currentCalendar || tab !== 'list') return;

    const calendarId = currentCalendar.id;
    let cancelled = false;
    const supabase = createClient();

    async function loadMembers() {
      setMembersLoading(true);
      setMembersError(null);

      const { data: memberRows, error: memberError } = await supabase
        .from('calendar_members')
        .select('user_id, role, joined_at')
        .eq('calendar_id', calendarId)
        .order('joined_at', { ascending: true });

      if (memberError) {
        if (cancelled) return;
        setMembersError(memberError.message);
        setMembersLoading(false);
        return;
      }

      const userIds = (memberRows || []).map((member) => member.user_id);
      const { data: profiles, error: profileError } = userIds.length
        ? await supabase
            .from('profiles')
            .select('id, display_name, email')
            .in('id', userIds)
        : { data: [], error: null };

      if (cancelled) return;
      if (profileError) setMembersError(profileError.message);

      const profileById = new Map(
        (profiles || []).map((profile) => [profile.id, profile]),
      );
      setMembers(
        (memberRows || []).map((member) => ({
          user_id: member.user_id,
          role: member.role as 'owner' | 'member',
          display_name: profileById.get(member.user_id)?.display_name ?? null,
          email: profileById.get(member.user_id)?.email ?? null,
        })),
      );
      setMembersLoading(false);
    }

    loadMembers();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentCalendar?.id, tab]);

  if (!isOpen) return null;

  const handleSaveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSettingsSaving(true);
    setSettingsStatus('');
    try {
      await onSaveDefaultCalendar(preferredCalendarId);
      setSettingsStatus('保存しました。次にアプリを開くときに反映されます。');
    } catch {
      setSettingsStatus('保存できませんでした。もう一度お試しください。');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      setErrorMsg('カレンダー名を入力してください');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await onCreateCalendar(newName.trim(), newDesc.trim());
      setNewName('');
      setNewDesc('');
      setTab('list');
    } catch (e: any) {
      setErrorMsg(e.message || '作成に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!inviteCode.trim()) {
      setErrorMsg('招待コードを入力してください');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const ok = await onJoinCalendar(inviteCode.trim());
      if (ok) {
        setInviteCode('');
        setTab('list');
      } else {
        setErrorMsg('招待コードが見つからないか、無効です');
      }
    } catch (e: any) {
      setErrorMsg(e.message || '参加に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = (cal: Calendar) => {
    navigator.clipboard.writeText(cal.invite_code);
    setCopiedId(cal.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#5c4d49]/35 backdrop-blur-[3px] flex items-center justify-center p-4">
      <div
        className="bg-white rounded-3xl border border-card-border shadow-soft w-full max-w-[480px] p-6 text-text-main animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-pink-accent flex items-center gap-2">
            <Users className="w-5 h-5 text-pink-accent" />
            <span>カレンダーの共有 & 管理</span>
          </h3>
          {userId && (
            <button
              type="button"
              className="ml-auto mr-2 flex shrink-0 items-center gap-1 rounded-full border border-card-border bg-white px-3 py-1.5 text-xs font-bold shadow-subtle hover:bg-pink-soft"
              aria-label="プロフィール"
              title="プロフィールの表示名を変更"
              onClick={() => {
                setName(profileName ?? '');
                setProfileError('');
                profileDialog.current?.showModal();
              }}
            >
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>プロフィール</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-main p-1 rounded-full hover:bg-pink-soft transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* タブ */}
        <div className="flex border-b border-card-border mb-4 text-xs font-bold">
          <button
            onClick={() => {
              setTab('list');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 border-b-2 transition-all ${
              tab === 'list'
                ? 'border-pink-accent text-pink-accent'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            参加中一覧 ({calendars.length})
          </button>
          <button
            onClick={() => {
              setTab('join');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 border-b-2 transition-all ${
              tab === 'join'
                ? 'border-pink-accent text-pink-accent'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            コードで参加
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('settings');
              setErrorMsg(null);
              if (!settingsSaving) {
                setPreferredCalendarId(defaultCalendarId);
                setSettingsStatus('');
              }
            }}
            className={`flex-1 py-2 border-b-2 transition-all ${
              tab === 'settings'
                ? 'border-pink-accent text-pink-accent'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            表示設定
          </button>
          <button
            onClick={() => {
              setTab('create');
              setErrorMsg(null);
            }}
            className={`hidden flex-1 py-2 border-b-2 transition-all ${
              tab === 'create'
                ? 'border-pink-accent text-pink-accent'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            新規作成
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
            {errorMsg}
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="mb-4 space-y-3">
            <label className="block text-sm font-bold">
              最初に表示するカレンダー
              <select
                value={preferredCalendarId}
                disabled={settingsSaving}
                onChange={(event) => {
                  setPreferredCalendarId(event.target.value);
                  setSettingsStatus('');
                }}
                className="mt-1.5 block w-full rounded-xl border border-card-border bg-bg-soft px-3 py-2 text-sm font-normal"
              >
                {calendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>{calendarLabel(calendar, calendars)}</option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={settingsSaving || preferredCalendarId === defaultCalendarId}
              className="rounded-xl bg-pink-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {settingsSaving ? '保存中…' : '保存'}
            </button>
            <p role="status" className="text-xs text-text-muted">{settingsStatus}</p>
          </form>
        )}

        {/* 参加中一覧 */}
        {tab === 'list' && (
          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1 mb-4">
            {calendars.map((cal) => {
              const isSelected = cal.id === currentCalendar?.id;
              return (
                <div
                  key={cal.id}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? 'bg-pink-soft border-pink-border ring-1 ring-pink-accent'
                      : 'bg-bg-soft border-card-border hover:bg-white'
                  }`}
                >
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => {
                      onSelectCalendar(cal);
                      onClose();
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="break-all font-bold text-sm text-text-main">{cal.name}</span>
                      {isSelected && (
                        <span className="text-[10px] bg-pink-accent text-white px-2 py-0.5 rounded-full font-bold">
                          表示中
                        </span>
                      )}
                    </div>
                    {cal.description && (
                      <p className="text-xs text-text-muted mt-0.5">{cal.description}</p>
                    )}
                  </div>

                  {userId && cal.created_by === userId && (
                    <button
                      type="button"
                      className="ml-2 shrink-0 rounded-xl border border-card-border bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-pink-soft"
                      onClick={() => {
                        setRenameTarget(cal);
                        setCalendarName(cal.name);
                        setRenameError('');
                        renameDialog.current?.showModal();
                      }}
                    >
                      名前変更
                    </button>
                  )}
                  {/* 招待コードコピーボタン */}
                  <button
                    onClick={() => copyCode(cal)}
                    className="ml-2 bg-white hover:bg-pink-soft border border-card-border px-2.5 py-1.5 rounded-xl text-xs font-medium text-text-muted hover:text-pink-accent transition-all flex items-center gap-1 shadow-subtle flex-shrink-0"
                    title="招待コードをコピー"
                  >
                    {copiedId === cal.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600 font-bold">コピー済</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>コード: {cal.invite_code}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* 招待コードで参加 */}
        {tab === 'list' && currentCalendar && (
          <section className="mb-4 border-t border-card-border pt-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-text-main">
              <Users className="h-4 w-4 text-pink-accent" />
              <span>参加者</span>
              {!membersLoading && <span className="text-xs text-text-muted">({members.length}人)</span>}
            </div>
            {membersLoading ? (
              <p className="text-xs text-text-muted">参加者を読み込み中...</p>
            ) : membersError ? (
              <p className="text-xs text-red-600">参加者を読み込めませんでした: {membersError}</p>
            ) : members.length === 0 ? (
              <p className="text-xs text-text-muted">参加者はいません。</p>
            ) : (
              <ul className="space-y-2">
                {members.map((member) => {
                  const displayName = member.user_id === userId ? profileName ?? member.display_name : member.display_name;
                  return (
                    <li key={member.user_id} className="flex items-center justify-between rounded-xl bg-bg-soft px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-main">
                          {displayName || member.email || '参加者'}
                        </p>
                        {displayName && member.email && (
                          <p className="truncate text-xs text-text-muted">{member.email}</p>
                        )}
                      </div>
                      <span className="ml-3 flex-shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-text-muted">
                        {member.role === 'owner' ? 'オーナー' : 'メンバー'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {tab === 'join' && (
          <div className="space-y-4 mb-4">
            <div>
              <label className="block text-xs font-bold text-text-main mb-1.5">
                共有された招待コードを入力
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="例: A1B2C3"
                  className="flex-1 px-3.5 py-2.5 bg-bg-soft border border-card-border rounded-xl text-sm font-mono tracking-widest uppercase outline-none focus:border-pink-accent focus:bg-white"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleJoin}
                  className="px-4 py-2.5 bg-pink-accent hover:bg-pink-hover text-white rounded-xl text-xs font-bold shadow-pink transition-all disabled:opacity-50 flex items-center gap-1"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>参加する</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              家族や友人が作成したカレンダーの「招待コード（6文字）」を入力すると、すぐに同じカレンダーを閲覧・予定追加できるようになります。
            </p>
          </div>
        )}

        {/* 新規作成 */}
        {tab === 'create' && (
          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-xs font-bold text-text-main mb-1">
                カレンダー名
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例: 我が家の予定、プロジェクトチーム"
                className="w-full px-3.5 py-2.5 bg-bg-soft border border-card-border rounded-xl text-sm outline-none focus:border-pink-accent focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-main mb-1">
                説明（任意）
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="例: 家族みんなのスケジュール共有用"
                className="w-full px-3.5 py-2.5 bg-bg-soft border border-card-border rounded-xl text-sm outline-none focus:border-pink-accent focus:bg-white"
              />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleCreate}
              className="w-full py-2.5 bg-pink-accent hover:bg-pink-hover text-white rounded-xl text-xs font-bold shadow-pink transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>新しい共有カレンダーを作成</span>
            </button>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-card-border">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#f2e7e4] hover:bg-[#ebdcd7] text-text-muted font-bold rounded-xl text-xs transition-colors"
          >
            閉じる
          </button>
        </div>
      </div>
      <dialog
        ref={renameDialog}
        aria-labelledby="calendar-rename-title"
        onCancel={(event) => { if (renameSaving) event.preventDefault(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-5 text-text-main shadow-soft backdrop:bg-[#5c4d49]/45"
      >
        <h2 id="calendar-rename-title" className="mb-4 text-lg font-bold">カレンダー名を変更</h2>
        <form onSubmit={saveCalendarName} aria-busy={renameSaving}>
          <label htmlFor="calendar-rename-name" className="block text-sm font-bold">カレンダー名</label>
          <input
            id="calendar-rename-name"
            className="mt-1 w-full rounded-xl border border-card-border px-3 py-2 text-sm"
            value={calendarName}
            onChange={(event) => { setCalendarName(event.target.value); setRenameError(''); }}
            disabled={renameSaving}
            required
          />
          <p className="mt-2 text-xs text-text-muted">変更後の名前は参加者全員に表示されます。</p>
          {renameError && <p role="alert" className="mt-2 text-sm text-red-700">{renameError}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => renameDialog.current?.close()} disabled={renameSaving}
              className="rounded-full border border-card-border px-4 py-2 text-sm">キャンセル</button>
            <button type="submit" disabled={renameSaving || !calendarName.trim() || calendarName.trim() === renameTarget?.name}
              className="rounded-full bg-[#536b58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              {renameSaving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        ref={profileDialog}
        aria-labelledby="profile-title"
        onCancel={(event) => { if (saving) event.preventDefault(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-5 text-text-main shadow-soft backdrop:bg-[#5c4d49]/45"
      >
        <h2 id="profile-title" className="mb-4 text-lg font-bold">プロフィール</h2>
        <form onSubmit={saveProfileName} aria-busy={saving}>
          <label htmlFor="profile-display-name" className="block text-sm font-bold">表示名</label>
          <input
            id="profile-display-name"
            className="mt-1 w-full rounded-xl border border-card-border px-3 py-2 text-sm"
            value={name}
            onChange={(event) => { setName(event.target.value); setProfileError(''); }}
            disabled={saving}
            required
          />
          {profileError && <p role="alert" className="mt-2 text-sm text-red-700">{profileError}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => profileDialog.current?.close()} disabled={saving}
              className="rounded-full border border-card-border px-4 py-2 text-sm">キャンセル</button>
            <button type="submit" disabled={saving || !name.trim() || name.trim() === profileName}
              className="rounded-full bg-[#536b58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
