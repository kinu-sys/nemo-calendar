'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setErrorMessage('再設定リンクを確認できませんでした。ログイン画面からメールを送り直してください。');
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error?.code === 'same_password') {
        setErrorMessage('以前とは異なるパスワードを入力してください。');
        return;
      }
      if (error) throw error;
      setPassword('');
      setSaved(true);
    } catch {
      setErrorMessage('パスワードを変更できませんでした。入力内容と通信状況を確認して、もう一度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[80vh] px-4">
      <main className="w-full max-w-md bg-white rounded-3xl border border-[#f2e3df] shadow-soft p-8 text-[#5c4d49]">
        <h1 className="text-xl font-bold">新しいパスワードを設定</h1>
        {saved ? (
          <div className="mt-4 space-y-4 text-sm">
            <p role="status">パスワードを変更しました。</p>
            <Link href="/" className="font-medium underline">カレンダーを開く</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {errorMessage && <p role="alert" className="text-sm text-red-700">{errorMessage}</p>}
            <div>
              <label htmlFor="new-password" className="block mb-1.5 text-sm font-bold">新しいパスワード（6文字以上）</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#faf4f2] border border-[#f2e3df] rounded-xl text-sm focus:ring-2 focus:ring-[#e89587]/20"
              />
            </div>
            <button type="submit" disabled={loading} className="w-full py-3 bg-[#e89587] hover:bg-[#dc8475] text-white font-bold rounded-xl text-sm disabled:opacity-60">
              {loading ? '変更中…' : 'パスワードを変更'}
            </button>
            <Link href="/login" className="block text-center text-sm font-medium underline">ログイン画面へ</Link>
          </form>
        )}
      </main>
    </div>
  );
}
