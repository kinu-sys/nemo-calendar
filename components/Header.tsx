'use client';

import React from 'react';
import { Calendar } from '@/types/database';
import Image from 'next/image';
import { Users, Settings, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { calendarLabel } from '@/lib/calendarLabels';
import { useRouter } from 'next/navigation';

interface HeaderProps {
  currentCalendar: Calendar | null;
  calendars: Calendar[];
  onSelectCalendar: (cal: Calendar) => void;
  onOpenCalendarManager: () => void;
  onOpenSettings?: () => void;
  userEmail?: string | null;
}

export const Header: React.FC<HeaderProps> = ({
  currentCalendar,
  calendars,
  onSelectCalendar,
  onOpenCalendarManager,
  onOpenSettings,
  userEmail,
}) => {
  const supabase = createClient();
  const router = useRouter();
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="journal-header">
      <img src="/decorations/heraldic-banner-complete.png" alt="" className="journal-decoration journal-banner" />
      <img src="/decorations/rose-curtain-repaired.png" alt="" className="journal-decoration journal-curtain" />
      <div className="min-w-0">
        <div className="journal-brand">
          <Image
            src="/branding/nemo-calendar-rose.png"
            alt="Nemo Calendar"
            width={300}
            height={100}
            sizes="(max-width: 639px) 200px, (min-width: 1600px) 360px, (max-width: 1199px) 280px, 310px"
            className="journal-logo"
          />
          <Image
            src="/decorations/books-and-herbs-final.png"
            alt=""
            width={1774}
            height={887}
            sizes="(max-width: 639px) 106px, (max-width: 1199px) 140px, 190px"
            className="journal-decoration journal-books"
          />
        </div>

        {/* カレンダー切り替えセレクター */}
        {currentCalendar && (
          <div className="hidden inline-flex items-center gap-1.5 bg-white border border-card-border px-3 py-1.5 rounded-2xl shadow-subtle text-xs font-bold text-text-main">
            <Users className="hidden w-3.5 h-3.5 text-pink-accent" />
            <select
              className="hidden bg-transparent outline-none cursor-pointer pr-1"
              value={currentCalendar.id}
              onChange={(e) => {
                const found = calendars.find((c) => c.id === e.target.value);
                if (found) onSelectCalendar(found);
              }}
            >
              {calendars.map((cal) => (
                <option key={cal.id} value={cal.id}>
                  {calendarLabel(cal, calendars)}
                </option>
              ))}
            </select>
            <button
              onClick={onOpenCalendarManager}
              className="ml-1 text-[11px] text-pink-accent hover:underline px-1 py-0.5"
              title="カレンダーの管理・共有・新規追加"
            >
              管理
            </button>
          </div>
        )}
      </div>

      {/* アクションボタン群 */}
      <div className="journal-actions flex items-center flex-wrap justify-end">
        {currentCalendar && (
          <button
            onClick={onOpenCalendarManager}
            className="bg-white hover:bg-pink-soft border border-card-border hover:border-pink-border text-text-main hover:text-pink-accent rounded-full text-xs font-bold transition-all shadow-subtle flex items-center"
            title="カレンダーの参加者を確認"
          >
            <Users className="w-3.5 h-3.5 text-pink-accent" />
            <span>参加者</span>
          </button>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-haspopup="dialog"
            className="bg-white hover:bg-pink-soft border border-card-border hover:border-pink-border text-text-main hover:text-pink-accent rounded-full text-xs font-bold transition-all shadow-subtle flex items-center"
          >
            <Settings className="w-3.5 h-3.5 text-pink-accent" aria-hidden="true" />
            <span>設定</span>
          </button>
        )}

        <button
          onClick={handleLogout}
          className="journal-logout bg-white hover:bg-red-50 border border-card-border hover:border-red-200 text-text-muted hover:text-red-500 rounded-full text-xs font-bold transition-all shadow-subtle flex items-center"
          aria-label="ログアウト"
          title={`ログイン中: ${userEmail || ''}`}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">ログアウト</span>
        </button>
      </div>
    </header>
  );
};
