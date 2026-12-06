import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'プライバシーポリシー | Nemo Calendar',
  description: 'Nemo Calendar の個人情報と Google アカウント情報の取り扱いについて。',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto my-8 max-w-3xl rounded-2xl bg-white px-6 py-8 text-stone-800 shadow-sm sm:my-12 sm:px-10">
      <p className="mb-2 text-sm font-semibold">Nemo Calendar</p>
      <h1 className="mb-4 text-2xl font-bold sm:text-3xl">プライバシーポリシー</h1>
      <p className="text-sm leading-7">
        Nemo Calendar は、予定を管理し、招待したメンバーとカレンダーを共有できるウェブアプリです。
        このページでは、サービスで取り扱う情報とその利用方法を説明します。
      </p>

      <div className="mt-7 space-y-6 text-sm leading-7">
        <section>
          <h2 className="mb-2 text-base font-bold">取得する情報と利用目的</h2>
          <p>
            メールアドレスで登録する場合は、メールアドレスと登録時に入力したニックネームを、
            アカウントの作成、本人の識別、ログインに利用します。
            予定、カレンダー名、日記、カスタムアイコンなどの入力内容は、保存、表示、編集および
            カレンダーの共有機能を提供するために利用します。
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-bold">Google ログインを利用する場合</h2>
          <p>
            Google アカウントでログインすると、Supabase Auth を通じて Google のアカウント識別子、
            メールアドレス、名前やプロフィール画像などの基本プロフィール情報を受け取ります。
            これらはアカウントの作成、識別、ログインに使用し、アカウント情報として Supabase に保存されます。
            Google の情報を広告目的で利用したり、販売したりすることはありません。
            Google ログインから Gmail や Google カレンダーの内容にアクセスすることはありません。
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-bold">共有と外部サービス</h2>
          <p>
            共有カレンダーの予定などは、そのカレンダーに参加しているメンバーに表示されます。
            日記は初期状態では記入した本人だけに表示されます。カレンダーに共有した日記は、そのカレンダーの参加者にも表示されます。
            サービスの提供に必要な範囲で、
            Google をログインに、Supabase を認証とデータ保存に、Vercel をサイトの配信に利用します。
            ログイン状態の維持にはブラウザの Cookie を使用します。
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-bold">保存と削除の問い合わせ</h2>
          <p>
            アカウント情報や入力内容は、ログインやカレンダー機能の提供に必要な間、保存します。
            アカウントや個人情報の削除、内容の確認・訂正、その他の問い合わせは
            <a className="mx-1 font-medium underline" href="mailto:kinu@solcube.jp">kinu@solcube.jp</a>
            までご連絡ください。
          </p>
        </section>
      </div>

      <Link className="mt-8 inline-block text-sm font-semibold underline" href="/login">
        ログイン画面へ
      </Link>
    </main>
  );
}
