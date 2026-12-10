import { createClient } from '@/lib/supabase/server';

function redirect(location: string) {
  return new Response(null, { status: 307, headers: { Location: location } });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const isReset = searchParams.get('next') === '/auth/reset-password';
  const next = isReset ? '/auth/reset-password' : '/';

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirect(next);
    }

    if (isReset) return redirect('/login?error=reset-failed');

    console.error('Google OAuth callback failed:', {
      code: error.code,
      message: error.message,
    });
    const reason = error.message || error.code || 'unknown';
    return redirect(`/login?error=auth-failed&reason=${encodeURIComponent(reason)}`);
  }

  return redirect(`/login?error=${isReset ? 'reset-failed' : 'auth-failed'}`);
}
