'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Eye, EyeOff } from 'lucide-react';
import styles from './login.module.css';

const fieldClass = 'w-full rounded-lg border border-[#d9c5a6] bg-[#fffdf7] px-3.5 py-2.5 text-sm outline-none placeholder:text-[#7d6b61] focus:border-[#8b474f] focus:ring-2 focus:ring-[#8b474f]/25';

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isReset, setIsReset] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === 'reset-failed') {
      setIsReset(true);
      setErrorMsg('再設定リンクを確認できませんでした。メールを送り直し、送信を依頼したブラウザーで最新のリンクを開いてください。');
    } else if (params.get('error') === 'auth-failed') {
      const reason = params.get('reason');
      setErrorMsg(
        `Googleの承認後、Calendarへのログイン完了に失敗しました。${reason ? `詳細: ${reason}` : 'もう一度お試しください。'}`
      );
    }
  }, []);

  const toggleReset = () => {
    setIsReset(!isReset);
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setMessage(null);
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setMessage(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      });
      if (error) throw error;
      setMessage('登録済みのアドレスには再設定メールが届きます。届かない場合は迷惑メールフォルダーも確認してください。');
    } catch {
      setErrorMsg('再設定メールの送信を受け付けられませんでした。しばらく待ってからもう一度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setLoading(true);

    try {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const authRequest = isSignUp
        ? supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                display_name: displayName || email.split('@')[0],
              },
            },
          })
        : supabase.auth.signInWithPassword({ email, password });
      const result = await Promise.race([
        authRequest,
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error('接続に時間がかかっています。ネットワークを確認して、もう一度お試しください。')),
            15000
          );
        }),
      ]).finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });
      if (result.error) throw result.error;

      if (isSignUp) {
        if (result.data.session) {
          router.push('/');
          router.refresh();
        } else {
          setMessage('確認メールを送信しました。メール内のリンクをクリックして登録を完了してください。（※メール確認を無効にしている場合はそのままログインできます）');
        }
      } else {
        if (!result.data.session) {
          throw new Error('ログイン応答は届きましたが、ログイン状態を確認できませんでした。もう一度お試しください。');
        }
        router.push('/');
        router.refresh();
      }
    } catch (err: any) {
      const reason = err?.message || '';
      console.error('ログイン処理に失敗しました:', reason);
      setErrorMsg(
        /fetch|network|load failed/i.test(reason)
          ? 'サーバーに接続できませんでした。ネットワークを確認して、もう一度お試しください。'
          : reason || '認証に失敗しました。入力内容を確認して、もう一度お試しください。'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setMessage(null);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Googleログインを開始できませんでした。SupabaseのGoogle認証設定を確認してください。');
      window.location.assign(data.url);
    } catch (err: any) {
      const reason = err?.message || '';
      console.error('Googleログインを開始できませんでした:', reason);
      setErrorMsg(
        /provider.*(not enabled|disabled|unsupported)|unsupported provider/i.test(reason)
          ? 'GoogleログインはSupabase側でまだ有効になっていません。AuthenticationのProvidersでGoogleを有効にしてください。'
          : reason || 'Googleログインを開始できませんでした。Supabaseの設定を確認してください。'
      );
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.spread}>
        <section className={styles.panel} aria-labelledby="login-heading">
          <header className={`${styles.brand} mb-5 text-center`}>
            <h1>
              <Image
                src="/branding/nemo-calendar-rose.png"
                alt="Nemo Calendar"
                width={300}
                height={100}
                priority
                className="mx-auto h-auto w-[250px] max-w-full"
              />
            </h1>
            <p className="mt-1 text-xs font-medium text-[#735d50]">
              みんなで使える、やさしい共有カレンダー
            </p>
          </header>

          {isReset ? (
            <div className="mb-6">
              <h2 id="login-heading" className={styles.heading}>パスワードを再設定</h2>
              <p className="mt-2 text-sm">
                登録したメールアドレスを入力し、届いたリンクをこのブラウザーで開いてください。
              </p>
              <p className="mt-2 text-xs">Googleで登録した方は「Googleでログイン / 登録」をお使いください。</p>
            </div>
          ) : (
            <h2 id="login-heading" className={`${styles.heading} mb-6`}>
              {isSignUp ? '新規アカウント作成' : 'ログイン'}
            </h2>
          )}

          {errorMsg && (
            <div role="alert" aria-live="polite" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {errorMsg}
            </div>
          )}

          {message && (
            <div role="status" className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-medium">
              {message}
            </div>
          )}

          <form onSubmit={isReset ? handleReset : handleSubmit} className="space-y-4">
            {!isReset && isSignUp && (
              <div>
                <label htmlFor="login-name" className="block text-xs font-bold mb-1.5">
                  お名前（ニックネーム）
                </label>
                <input
                  id="login-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="例: みかん、田中"
                  className={fieldClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-xs font-bold text-[#5c4d49] mb-1.5">
                メールアドレス
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={fieldClass}
              />
            </div>

            {!isReset && <div>
              <label htmlFor="login-password" className="block text-xs font-bold mb-1.5">
                パスワード
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6文字以上のパスワード"
                  className={`${fieldClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'パスワードを隠す' : 'パスワードを表示'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-[#735d50] hover:text-[#71363f]"
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>}

            {!isReset && !isSignUp && (
              <div className="flex flex-col items-center gap-2 text-center text-[#4c654d]">
                <button type="button" disabled={loading} onClick={toggleReset} className="text-[13px]/5 font-medium underline">
                  パスワードを忘れた方
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setIsSignUp(true);
                    setErrorMsg(null);
                    setMessage(null);
                  }}
                  className="text-[13px]/5 font-medium underline"
                >
                  初めての方はアカウント作成
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg border border-[#71363f] bg-[#843f49] px-3 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#71363f] disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? '処理中...' : isReset ? '再設定メールを送る' : isSignUp ? '登録して始める' : 'ログイン'}
            </button>
            {(isReset || isSignUp) && (
              <button type="button" disabled={loading} onClick={() => {
                if (isReset) {
                  toggleReset();
                } else {
                  setIsSignUp(false);
                  setErrorMsg(null);
                  setMessage(null);
                }
              }} className="block mx-auto text-sm font-medium underline">
                ログインに戻る
              </button>
            )}
            {loading && !isReset && (
              <p role="status" aria-live="polite" className="text-center text-xs text-[#735d50]">
                Supabaseに接続しています。15秒以内に応答がない場合はエラーを表示します。
              </p>
            )}
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#735d50]">
            <span className="h-px flex-1 bg-[#d9c5a6]" />
            または
            <span className="h-px flex-1 bg-[#d9c5a6]" />
          </div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#d9c5a6] bg-[#fffdf7] px-2 py-3 text-sm font-bold transition-colors hover:bg-[#f5ecd9] disabled:cursor-wait disabled:opacity-60"
          >
            <svg aria-hidden="true" viewBox="0 0 48 48" className="w-5 h-5">
              <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
              <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z" />
              <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
            </svg>
            Googleでログイン / 登録
          </button>

          <a href="/privacy" className="mt-4 block text-center text-xs font-medium text-[#5c4d49] underline">
            プライバシーポリシー
          </a>

          <Image
            src="/decorations/books-and-herbs-final.png"
            alt=""
            width={1774}
            height={887}
            sizes="163px"
            className="mx-auto mt-6 block h-auto w-[163px] max-w-full"
          />
        </section>
      </div>
    </main>
  );
}
