'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Mail } from 'lucide-react';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );
}

/** Traduce los errores de Supabase, que llegan en inglés y suenan a máquina. */
function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'El correo o la contraseña no coinciden.';
  if (m.includes('email not confirmed')) return 'Te enviamos un correo para confirmar tu cuenta. Revísalo y vuelve a entrar.';
  if (m.includes('user already registered')) return 'Ya existe una cuenta con ese correo. Inicia sesión.';
  if (m.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un minuto y vuelve a probar.';
  return message;
}

export function SignInForm() {
  const params = useSearchParams();
  const next = params.get('next') ?? '/inicio';
  const invite = params.get('invite');

  const [mode, setMode] = useState<'google' | 'email'>('google');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState(params.get('error') ? 'No pudimos completar el ingreso. Inténtalo de nuevo.' : '');
  const [notice, setNotice] = useState('');

  function callbackUrl() {
    const url = new URL('/auth/callback', window.location.origin);
    url.searchParams.set('next', next);
    if (invite) url.searchParams.set('invite', invite);
    return url.toString();
  }

  async function signInWithGoogle() {
    setLoading('google');
    setError('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: callbackUrl(),
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    });
    if (error) {
      setError(friendlyError(error.message));
      setLoading(null);
    }
    // Si va bien, el navegador ya se está yendo a Google: no quitamos el loader.
  }

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading('email');
    setError('');
    setNotice('');

    const supabase = createClient();
    const { error } = isSignUp
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callbackUrl() },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(friendlyError(error.message));
      setLoading(null);
      return;
    }

    if (isSignUp) {
      setNotice('Revisa tu correo para confirmar la cuenta.');
      setLoading(null);
      return;
    }

    // Recarga completa: el middleware necesita leer la cookie nueva.
    window.location.assign(invite ? `/auth/callback?invite=${invite}` : next);
  }

  return (
    <div className="w-full max-w-sm space-y-5">
      <Button
        onClick={signInWithGoogle}
        disabled={loading !== null}
        variant="outline"
        className="h-12 w-full gap-3 rounded-xl border-2 text-base font-medium"
      >
        {loading === 'google' ? <Loader2 className="size-5 animate-spin" /> : <GoogleMark />}
        Continuar con Google
      </Button>

      {mode === 'google' ? (
        <button
          type="button"
          onClick={() => setMode('email')}
          className="w-full text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Prefiero usar mi correo
        </button>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">o con tu correo</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={submitEmail} className="space-y-3">
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="tucorreo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-12 rounded-xl"
            />
            <Input
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="h-12 rounded-xl"
            />
            <Button type="submit" disabled={loading !== null} className="h-12 w-full gap-2 rounded-xl text-base">
              {loading === 'email' ? <Loader2 className="size-5 animate-spin" /> : <Mail className="size-5" />}
              {isSignUp ? 'Crear mi cuenta' : 'Entrar'}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              setIsSignUp((v) => !v);
              setError('');
              setNotice('');
            }}
            className="w-full text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {isSignUp ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Créala gratis'}
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
          {notice}
        </p>
      )}

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Al continuar aceptas nuestros{' '}
        <a href="/terminos" className="underline underline-offset-2">términos</a> y la{' '}
        <a href="/privacidad" className="underline underline-offset-2">política de privacidad</a>.
      </p>
    </div>
  );
}
