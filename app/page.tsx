'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { Calendar, CalendarEvent, IconItem } from '@/types/database';
import { DEFAULT_ICONS } from '@/lib/constants';
import { sortEventsByStartTime } from '@/lib/eventOrder';
import { Header } from '@/components/Header';
import { CalendarView } from '@/components/CalendarView';
import { DailyJournal } from '@/components/DailyJournal';
import { DaySchedule, SidePanel } from '@/components/SidePanel';
import { IconManageModal } from '@/components/IconManageModal';
import { CalendarManagerModal } from '@/components/CalendarManagerModal';
import { PersonalSettingsDialog } from '@/components/PersonalSettingsDialog';
import { EventEditModal, type EventUpdates } from '@/components/EventEditModal';
import { isMultiDayEvent } from '@/lib/eventSpans';

const PERSONAL_CALENDAR_NAME = 'マイカレンダー';
const arrowDayOffsets = new Map([
  ['ArrowLeft', -1],
  ['ArrowRight', 1],
  ['ArrowUp', -7],
  ['ArrowDown', 7],
]);

function getInitialCalendar(calendars: Calendar[], user: User | null) {
  return calendars.find((calendar) => calendar.id === user?.user_metadata.default_calendar_id)
    ?? calendars.find((calendar) => calendar.name === PERSONAL_CALENDAR_NAME && calendar.created_by === user?.id)
    ?? calendars
      .filter((calendar) => calendar.created_by === user?.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
    ?? calendars[0];
}

// 日付キーフォーマット YYYY-MM-DD
function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CalendarAppPage() {
  const supabase = createClient();
  const router = useRouter();

  // ユーザー & カレンダー状態
  const [user, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [currentCalendar, setCurrentCalendar] = useState<Calendar | null>(null);

  // カレンダー表示状態
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(formatDateKey(new Date()));
  const [journalMonth, setJournalMonth] = useState<{ key: string; dates: Set<string> } | null>(null);
  const [journalRevision, setJournalRevision] = useState(0);
  const userId = user?.id;
  const weekStartKey = userId ? `nemo-calendar:week-start:${userId}` : null;
  const [weekStartPreference, setWeekStartPreference] = useState<{ key: string; day: 0 | 1 }>();
  const weekStartsOn = weekStartPreference?.key === weekStartKey ? weekStartPreference.day : 1;

  useEffect(() => {
    if (!weekStartKey) return;
    try {
      const day = window.localStorage.getItem(weekStartKey) === '0' ? 0 : 1;
      setWeekStartPreference({ key: weekStartKey, day });
    } catch {
      setWeekStartPreference(undefined);
    }
  }, [weekStartKey]);

  function saveWeekStart(day: 0 | 1) {
    if (!weekStartKey) return;
    window.localStorage.setItem(weekStartKey, String(day));
    setWeekStartPreference({ key: weekStartKey, day });
  }
  const calendarId = currentCalendar?.id;
  const monthStart = formatDateKey(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
  const nextMonthStart = formatDateKey(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  const journalMonthKey = `${userId}:${calendarId}:${monthStart}`;

  useEffect(() => {
    if (!userId || !calendarId) return;
    const controller = new AbortController();

    async function loadJournalDates() {
      const { data, error } = await supabase.from('daily_journal')
        .select('entry_date').or(`user_id.eq.${userId},shared_calendar_id.eq.${calendarId}`)
        .gte('entry_date', monthStart).lt('entry_date', nextMonthStart)
        .abortSignal(controller.signal);
      if (!error && !controller.signal.aborted) {
        setJournalMonth({ key: journalMonthKey, dates: new Set(data.map((entry) => entry.entry_date)) });
      }
    }

    void loadJournalDates();
    return () => controller.abort();
  }, [calendarId, journalMonthKey, journalRevision, monthStart, nextMonthStart, supabase, userId]);

  // データ状態
  const [events, setEvents] = useState<Record<string, CalendarEvent[]>>({});
  const multiDayEvents = useMemo(() => Object.values(events).flat().filter(isMultiDayEvent), [events]);
  const [customIcons, setCustomIcons] = useState<IconItem[]>(DEFAULT_ICONS);
  const [loading, setLoading] = useState<boolean>(true);
  const [calendarLoadError, setCalendarLoadError] = useState<string | null>(null);
  const calendarInitStarted = useRef(false);

  // モーダル状態
  const [isEventModalOpen, setIsEventModalOpen] = useState<boolean>(false);
  const [eventModalIconKey, setEventModalIconKey] = useState<string | undefined>(undefined);
  const [isIconManagerOpen, setIsIconManagerOpen] = useState<boolean>(false);
  const [isCalendarManagerOpen, setIsCalendarManagerOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const dayScheduleDialog = useRef<HTMLDialogElement>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [duplicatingEvent, setDuplicatingEvent] = useState<CalendarEvent | null>(null);

  // 1. 初期化: ユーザーとカレンダー一覧取得
  useEffect(() => {
    if (calendarInitStarted.current) return;
    calendarInitStarted.current = true;

    async function initUserAndCalendars() {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUser(user);

      // ユーザーの所属カレンダーを取得
      const [{ data: memberRows, error: memberErr }, { data: profile }] = await Promise.all([
        supabase.from('calendar_members').select('calendar_id, calendars (*)').eq('user_id', user.id),
        supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
      ]);
      setProfileName(profile?.display_name?.trim() || null);

      if (memberErr) {
        console.error('カレンダー取得エラー:', memberErr);
        setCalendarLoadError(`カレンダーを読み込めませんでした: ${memberErr.message}`);
        setCalendars([]);
        setCurrentCalendar(null);
        setLoading(false);
        return;
      }

      let calList: Calendar[] = [];
      if (memberRows && memberRows.length > 0) {
        calList = memberRows
          .map((r: any) => r.calendars)
          .filter(Boolean) as Calendar[];
      }

      // カレンダーが1つもない場合はデフォルトの「マイカレンダー」を作成
      if (calList.length === 0) {
        const { error: createErr } = await supabase
          .from('calendars')
          .insert({
            name: PERSONAL_CALENDAR_NAME,
            description: '個人・共有の予定',
            created_by: user.id,
          });

        if (createErr) {
          console.error('カレンダー作成エラー:', createErr);
          setCalendarLoadError(`カレンダーを作成できませんでした: ${createErr.message}`);
        }
      }

      // If the calendar was inserted, load it through the membership row
      // created by the database trigger rather than INSERT ... RETURNING.
      if (calList.length === 0) {
        const { data: refreshedMembers, error: refreshErr } = await supabase
          .from('calendar_members')
          .select('calendar_id, calendars (*)')
          .eq('user_id', user.id);

        if (refreshErr) {
          console.error('Calendar lookup after create failed:', refreshErr);
          setCalendarLoadError(`作成したカレンダーを読み込めませんでした: ${refreshErr.message}`);
        } else if (refreshedMembers) {
          calList = refreshedMembers
            .map((r: any) => r.calendars)
            .filter(Boolean) as Calendar[];
        }
      }

      setCalendars(calList);
      if (calList.length > 0) {
        setCurrentCalendar(getInitialCalendar(calList, user));
      }
      setLoading(false);
    }

    initUserAndCalendars();
  }, [router, supabase]);

  // 2. カレンダー切替時のイベント & アイコン取得 & Realtime購読
  const loadCalendarData = useCallback(async (calId: string) => {
    // イベント取得
    const { data: eventRows, error: eventErr } = await supabase
      .from('events')
      .select('*')
      .eq('calendar_id', calId);

    if (eventErr) {
      console.error('イベント取得エラー:', eventErr);
    } else if (eventRows) {
      const grouped: Record<string, CalendarEvent[]> = {};
      eventRows.forEach((ev: CalendarEvent) => {
        if (!grouped[ev.date]) grouped[ev.date] = [];
        grouped[ev.date].push(ev);
      });
      setEvents(grouped);
    }

    // アイコン取得
    const { data: iconRows, error: iconErr } = await supabase
      .from('custom_icons')
      .select('*')
      .eq('calendar_id', calId);

    if (iconErr) {
      console.error('アイコン取得エラー:', iconErr);
    } else if (iconRows && iconRows.length > 0) {
      const dbIcons: IconItem[] = iconRows.map((ic: any) => ({
        id: ic.id,
        key: ic.key,
        label: ic.label,
      }));
      setCustomIcons([...DEFAULT_ICONS, ...dbIcons]);
    } else {
      setCustomIcons(DEFAULT_ICONS);
    }
  }, [supabase]);

  useEffect(() => {
    if (!currentCalendar) return;

    loadCalendarData(currentCalendar.id);

    // Supabase Realtimeチャンネルの購読（予定の即時同期）
    const channel = supabase
      .channel(`calendar-${currentCalendar.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events',
          filter: `calendar_id=eq.${currentCalendar.id}`,
        },
        () => {
          // 他メンバーによる追加・更新・削除を即時再同期
          loadCalendarData(currentCalendar.id);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'custom_icons',
          filter: `calendar_id=eq.${currentCalendar.id}`,
        },
        () => {
          loadCalendarData(currentCalendar.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentCalendar, loadCalendarData, supabase]);

  // ナビゲーション操作
  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };
  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(formatDateKey(today));
  };

  // 予定の追加
  const handleSaveEvent = async ({ end_date, ...updates }: EventUpdates) => {
    if (!currentCalendar) {
      throw new Error('保存先のカレンダーが選択されていません。カレンダーを選び直してください。');
    }
    if (!user) {
      throw new Error('ログイン状態を確認できません。いったんログアウトして、もう一度ログインしてください。');
    }

    const { data, error } = await supabase
      .from('events')
      .insert({
        calendar_id: currentCalendar.id,
        ...updates,
        ...(end_date ? { end_date } : {}),
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('予定の保存エラー:', error);
      if (error.message.match(/could not find the .*importance.*column|could not find the 'importance' column/i)) {
        throw new Error('重要度カラムがSupabaseにありません。supabase/migrations/202611070001_add_event_importance.sql を適用してください。');
      }
      if (error.message.match(/could not find the .*countdown_enabled.*column|could not find the 'countdown_enabled' column/i)) throw new Error('カウントダウン用カラムがSupabaseにありません。supabase/migrations/202611070002_add_event_countdown.sql を適用してください。');
      throw new Error(error.message);
    }

    if (data) {
      setEvents((prev) => ({
        ...prev,
        [updates.date]: [...(prev[updates.date] ?? []).filter((event) => event.id !== data.id), data],
      }));
      return;
    }

    throw new Error('保存結果を確認できませんでした。画面を更新して予定一覧を確認してください。');
  };

  // 予定の削除
  const handleDeleteEvent = async (eventId: string) => {
    const { error } = await supabase.from('events').delete().eq('id', eventId);
    if (error) {
      alert(`削除に失敗しました: ${error.message}`);
      return;
    }
    setEvents((prev) => {
      const date = Object.keys(prev).find((key) => prev[key].some((event) => event.id === eventId));
      if (!date) return prev;
      return { ...prev, [date]: prev[date].filter((event) => event.id !== eventId) };
    });
  };

  const handleDuplicateEvent = (event: CalendarEvent) => {
    setEditingEvent(null);
    setDuplicatingEvent(event);
  };

  const handleSaveDuplicate = async (event: CalendarEvent, { end_date, ...updates }: EventUpdates) => {
    if (!user) {
      throw new Error('ログイン状態を確認できません。');
    }

    const duplicate = {
      calendar_id: event.calendar_id,
      ...updates,
      ...(end_date ? { end_date } : {}),
      created_by: user.id,
    };
    let result = await supabase.from('events').insert(duplicate).select().single();
    if (result.error?.message.match(/could not find the .*importance.*column|could not find the 'importance' column/i)) {
      throw new Error('重要度カラムがSupabaseにありません。supabase/migrations/202611070001_add_event_importance.sql を適用してください。');
    }
    if (result.error?.message.match(/could not find the .*countdown_enabled.*column|could not find the 'countdown_enabled' column/i)) throw new Error('カウントダウン用カラムがSupabaseにありません。supabase/migrations/202611070002_add_event_countdown.sql を適用してください。');
    const missingDetailColumn = Boolean(result.error?.message.match(/could not find the .* column .* schema cache/i));

    if (result.error && missingDetailColumn && !end_date) {
      result = await supabase
        .from('events')
        .insert({
          calendar_id: event.calendar_id,
          date: updates.date,
          title: updates.title,
          icon_key: updates.icon_key,
          importance: updates.importance,
          created_by: user.id,
        })
        .select()
        .single();
    }

    if (result.error) {
      throw new Error(result.error.message);
    }
    if (!result.data) {
      throw new Error('複製結果を確認できませんでした。画面を更新して予定一覧を確認してください。');
    }

    const copiedEvent = result.data as CalendarEvent;
    setEvents((prev) => ({
      ...prev,
      [copiedEvent.date]: [...(prev[copiedEvent.date] ?? []).filter((event) => event.id !== copiedEvent.id), copiedEvent],
    }));
    setSelectedDateStr(copiedEvent.date);
    const [year, month] = copiedEvent.date.split('-').map(Number);
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleUpdateEvent = async (event: CalendarEvent, { end_date, ...updates }: EventUpdates) => {
    let { data, error } = await supabase
      .from('events')
      .update({ ...updates, ...(end_date || event.end_date ? { end_date } : {}) })
      .eq('id', event.id)
      .select()
      .single();

    const detailsChanged =
      updates.start_time !== (event.start_time ?? null) ||
      updates.end_time !== (event.end_time ?? null) ||
      updates.location !== (event.location ?? null) ||
      updates.memo !== (event.memo ?? null) ||
      updates.importance !== (event.importance ?? 'normal');
    const anyDetailsChanged = detailsChanged || updates.countdown_enabled !== (event.countdown_enabled ?? false) || Boolean(end_date || event.end_date);
    const missingDetailColumn = Boolean(error?.message.match(/could not find the .* column .* schema cache/i));

    if (error?.message.match(/could not find the .*importance.*column|could not find the 'importance' column/i)) {
      throw new Error('重要度カラムがSupabaseにありません。supabase/migrations/202611070001_add_event_importance.sql を適用してください。');
    }

    if (error?.message.match(/could not find the .*countdown_enabled.*column|could not find the 'countdown_enabled' column/i)) throw new Error('カウントダウン用カラムがSupabaseにありません。supabase/migrations/202611070002_add_event_countdown.sql を適用してください。');
    if (error && missingDetailColumn && !anyDetailsChanged) {
      // Allow title/icon edits on databases that have not applied the detail migration yet.
      const fallback = await supabase
        .from('events')
        .update({ date: updates.date, title: updates.title, icon_key: updates.icon_key, importance: updates.importance })
        .eq('id', event.id)
        .select()
        .single();
      data = fallback.data;
      error = fallback.error;
    } else if (error && missingDetailColumn) {
      throw new Error('予定の詳細用カラムがSupabaseにありません。supabase/migrations/202611030001_add_event_details.sql をSupabaseのSQL Editorで実行してから、もう一度保存してください。');
    }
    if (error) throw new Error(error.message);
    if (!data) throw new Error('保存結果を確認できませんでした。');
    const updated = data as CalendarEvent;
    setEvents((prev) => {
      const next = { ...prev };
      next[event.date] = (next[event.date] ?? []).filter((item) => item.id !== updated.id);
      if (next[event.date].length === 0) delete next[event.date];
      next[updated.date] = [...(next[updated.date] ?? []).filter((item) => item.id !== updated.id), updated];
      return next;
    });
    setSelectedDateStr(updated.date);
    const [year, month] = updated.date.split('-').map(Number);
    setCurrentDate(new Date(year, month - 1, 1));
  };

  // アイコン操作
  const handleAddCustomIcon = async (char: string, label: string) => {
    if (!currentCalendar) return;
    const { data, error } = await supabase
      .from('custom_icons')
      .insert({
        calendar_id: currentCalendar.id,
        key: char,
        label,
      })
      .select()
      .single();

    if (error) {
      alert(`アイコン追加に失敗しました: ${error.message}`);
      return;
    }
    if (data) {
      setCustomIcons((prev) => [
        ...prev,
        { id: data.id, key: data.key, label: data.label },
      ]);
    }
  };

  const handleDeleteCustomIcon = async (item: IconItem) => {
    if (!item.id) {
      // 初期アイコンはローカル配列から非表示にするか、確認
      if (customIcons.length <= 1) {
        alert('アイコンは最低1つ残してください');
        return;
      }
      setCustomIcons((prev) => prev.filter((i) => i.key !== item.key));
      return;
    }
    const { error } = await supabase.from('custom_icons').delete().eq('id', item.id);
    if (error) {
      alert(`アイコン削除に失敗しました: ${error.message}`);
      return;
    }
    setCustomIcons((prev) => prev.filter((i) => i.id !== item.id));
  };

  const handleResetIcons = async () => {
    if (!currentCalendar) return;
    await supabase.from('custom_icons').delete().eq('calendar_id', currentCalendar.id);
    setCustomIcons(DEFAULT_ICONS);
  };

  // カレンダー操作
  const defaultCalendarId = getInitialCalendar(calendars, user)?.id ?? '';

  const handleSaveDefaultCalendar = async (calendarId: string) => {
    const { data, error } = await supabase.auth.updateUser({
      data: { default_calendar_id: calendarId },
    });
    if (error) throw error;
    setUser(data.user);
  };

  const handleCreateCalendar = async (name: string, description: string) => {
    if (!user) return;
    const { data, error } = await supabase
      .from('calendars')
      .insert({
        name,
        description,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) throw error;
    if (data) {
      setCalendars((prev) => [...prev, data]);
      setCurrentCalendar(data);
    }
  };

  const handleRenameCalendar = async (calendarId: string, name: string) => {
    if (!user || !calendars.some((calendar) => calendar.id === calendarId && calendar.created_by === user.id)) {
      throw new Error('カレンダーの名前を変更する権限がありません。');
    }

    const { data, error } = await supabase.from('calendars')
      .update({ name })
      .eq('id', calendarId)
      .eq('created_by', user.id)
      .select('name')
      .single();

    if (error) throw error;
    setCalendars((previous) => previous.map((calendar) =>
      calendar.id === calendarId ? { ...calendar, name: data.name } : calendar,
    ));
    setCurrentCalendar((previous) =>
      previous?.id === calendarId ? { ...previous, name: data.name } : previous,
    );
  };

  const handleJoinCalendar = async (code: string): Promise<boolean> => {
    if (!user) return false;
    const { data, error } = await supabase.rpc('join_calendar_by_code', { code });
    if (error || !data || !data.success) {
      return false;
    }
    // カレンダー再読み込み
    const { data: memberRows } = await supabase
      .from('calendar_members')
      .select('calendar_id, calendars (*)')
      .eq('user_id', user.id);

    if (memberRows) {
      const cals = memberRows.map((r: any) => r.calendars).filter(Boolean) as Calendar[];
      setCalendars(cals);
      const target = cals.find((c) => c.id === data.calendar_id);
      if (target) setCurrentCalendar(target);
    }
    return true;
  };

  const handleSelectDate = useCallback((date: string) => {
    const [year, month] = date.split('-').map(Number);
    setCurrentDate((current) =>
      year === current.getFullYear() && month - 1 === current.getMonth()
        ? current
        : new Date(year, month - 1, 1)
    );
    setSelectedDateStr(date);
  }, []);

  useEffect(() => {
    if (loading || calendarLoadError || isEventModalOpen || editingEvent || duplicatingEvent ||
        isIconManagerOpen || isCalendarManagerOpen || isSettingsOpen) return;

    const handleArrowKey = (event: KeyboardEvent) => {
      const offset = arrowDayOffsets.get(event.key);
      if (offset === undefined || event.defaultPrevented || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          dayScheduleDialog.current?.open || !window.matchMedia('(orientation: landscape)').matches) return;

      const target = event.target;
      if (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest('input, textarea, select, [role="combobox"]'))) return;

      const [year, month, day] = selectedDateStr.split('-').map(Number);
      event.preventDefault();
      handleSelectDate(formatDateKey(new Date(year, month - 1, day + offset)));
    };

    window.addEventListener('keydown', handleArrowKey);
    return () => window.removeEventListener('keydown', handleArrowKey);
  }, [
    loading, calendarLoadError, isEventModalOpen, editingEvent, duplicatingEvent,
    isIconManagerOpen, isCalendarManagerOpen, isSettingsOpen, selectedDateStr, handleSelectDate,
  ]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-text-muted gap-3">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-accent" />
        <p className="text-xs font-bold">Nemo Calendar を読み込み中...</p>
      </div>
    );
  }

  if (calendarLoadError) {
    return (
      <div className="app-container flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p className="font-bold">カレンダーを開けませんでした</p>
          <p className="mt-2 break-words">{calendarLoadError}</p>
          <p className="mt-3 text-red-600">管理者にSupabaseのカレンダー権限設定を確認してもらってください。</p>
        </div>
      </div>
    );
  }

  const eventsForDate = (date: string) => [
    ...(events[date] ?? []),
    ...multiDayEvents.filter((event) => event.date < date && event.end_date >= date),
  ];
  const selectedDayEvents = sortEventsByStartTime(eventsForDate(selectedDateStr));

  const openNewEventModal = (iconKey?: string) => {
    setEventModalIconKey(iconKey);
    setIsEventModalOpen(true);
  };

  const handleOpenDate = (date: string) => {
    handleSelectDate(date);
    if (eventsForDate(date).length) {
      dayScheduleDialog.current?.showModal();
    } else {
      openNewEventModal();
    }
  };

  const handleEditEvent = (event: CalendarEvent) => {
    dayScheduleDialog.current?.close();
    setDuplicatingEvent(null);
    setEditingEvent(event);
  };

  return (
    <div className="nemo-journal mx-auto w-full max-w-[2240px]">
      {/* ヘッダー */}
      <Header
        currentCalendar={currentCalendar}
        calendars={calendars}
        onSelectCalendar={(cal) => setCurrentCalendar(cal)}
        onOpenCalendarManager={() => setIsCalendarManagerOpen(true)}
        onOpenSettings={userId ? () => setIsSettingsOpen(true) : undefined}
        userEmail={user?.email}
      />

      {/* カレンダー・日記と選択日の予定 */}
      <div className="journal-content grid grid-cols-1 items-start gap-4 lg:landscape:grid-cols-[minmax(0,1fr)_300px] xl:gap-5">
        {/* 左: カレンダー */}
        <div className="journal-main min-w-0">
        <CalendarView
          weekStartsOn={weekStartsOn}
          currentDate={currentDate}
          selectedDateStr={selectedDateStr}
          events={events}
          multiDayEvents={multiDayEvents}
          journalDates={journalMonth?.key === journalMonthKey ? journalMonth.dates : undefined}
          onSelectDate={handleSelectDate}
          onOpenDate={handleOpenDate}
          onEditEvent={handleEditEvent}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onChangeMonth={(year, month) => setCurrentDate(new Date(year, month, 1))}
          onToday={handleToday}
        />
        {userId && currentCalendar && (
          <div className="journal-diary min-w-0">
            <DailyJournal key={userId} userId={userId} date={selectedDateStr}
              authorName={profileName || user.user_metadata.display_name || user.user_metadata.full_name || user.email?.split('@')[0] || '自分'}
              calendar={currentCalendar} calendars={calendars}
              onSaved={() => setJournalRevision((value) => value + 1)} />
          </div>
        )}
        </div>

        {/* 右: サイドパネル */}
        <SidePanel
          selectedDateStr={selectedDateStr}
          dayEvents={selectedDayEvents}
          countdownEvents={Object.values(events).flat().filter((item) => item.countdown_enabled && item.date >= new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date())).sort((a, b) => a.date.localeCompare(b.date))}
          quickIcons={customIcons}
          onSelectCountdownDate={handleOpenDate}
          onOpenAddModal={openNewEventModal}
          onDeleteEvent={handleDeleteEvent}
          onOpenIconManager={() => setIsIconManagerOpen(true)}
          onEditEvent={handleEditEvent}
          onDuplicateEvent={handleDuplicateEvent}
        />
      </div>

      <div className="journal-footer" aria-hidden="true">
        <img src="/decorations/botanical-corner-open.png" alt="" className="journal-decoration journal-footer-flower journal-footer-flower-left" />
        <span className="journal-footer-rule journal-footer-rule-left" />
        <img src="/decorations/open-book.png" alt="" className="journal-decoration journal-footer-book" />
        <span className="journal-footer-rule journal-footer-rule-right" />
        <img src="/decorations/botanical-corner-open-mirrored.png" alt="" className="journal-decoration journal-footer-flower journal-footer-flower-right" />
      </div>

      <dialog
        ref={dayScheduleDialog}
        aria-label="選択した日の予定"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-3xl bg-white text-text-main shadow-soft backdrop:bg-[#5c4d49]/45"
      >
        <div className="sticky top-0 z-10 flex justify-end border-b border-card-border bg-white px-4 py-2">
          <form method="dialog">
            <button type="submit" className="rounded-full bg-pink-soft px-4 py-2 text-sm font-bold hover:bg-pink-border">
              閉じる
            </button>
          </form>
        </div>
        <DaySchedule
          selectedDateStr={selectedDateStr}
          dayEvents={selectedDayEvents}
          onOpenAddModal={() => {
            dayScheduleDialog.current?.close();
            openNewEventModal();
          }}
          onDeleteEvent={handleDeleteEvent}
          onEditEvent={handleEditEvent}
          onDuplicateEvent={(event) => {
            dayScheduleDialog.current?.close();
            handleDuplicateEvent(event);
          }}
        />
      </dialog>

      <EventEditModal
        event={duplicatingEvent ?? editingEvent}
        isOpen={isEventModalOpen}
        initialDate={selectedDateStr}
        initialIconKey={eventModalIconKey}
        isDuplicate={Boolean(duplicatingEvent)}
        icons={customIcons}
        onClose={() => { setIsEventModalOpen(false); setEditingEvent(null); setDuplicatingEvent(null); }}
        onSave={duplicatingEvent ? handleSaveDuplicate : handleUpdateEvent}
        onCreate={handleSaveEvent}
      />

      {/* アイコン管理モーダル */}
      <IconManageModal
        isOpen={isIconManagerOpen}
        icons={customIcons}
        onClose={() => setIsIconManagerOpen(false)}
        onAddIcon={handleAddCustomIcon}
        onDeleteIcon={handleDeleteCustomIcon}
        onResetIcons={handleResetIcons}
      />

      {isSettingsOpen && userId && (
        <PersonalSettingsDialog
          key={userId}
          userId={userId}
          calendars={calendars}
          profileName={profileName}
          onProfileNameSaved={setProfileName}
          weekStartsOn={weekStartsOn}
          onSaveWeekStart={saveWeekStart}
          defaultCalendarId={defaultCalendarId}
          onSaveDefaultCalendar={handleSaveDefaultCalendar}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {/* カレンダー管理・共有モーダル */}
      <CalendarManagerModal
        isOpen={isCalendarManagerOpen}
        userId={userId}
        profileName={profileName}
        calendars={calendars}
        currentCalendar={currentCalendar}
        onClose={() => setIsCalendarManagerOpen(false)}
        onSelectCalendar={(cal) => setCurrentCalendar(cal)}
        onCreateCalendar={handleCreateCalendar}
        onRenameCalendar={handleRenameCalendar}
        onJoinCalendar={handleJoinCalendar}
      />
    </div>
  );
}
