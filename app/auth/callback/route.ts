import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Callback de OAuth. Supabase redirige aquí con un `code` que canjeamos por
 * la sesión y guardamos en cookies.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const invite = searchParams.get('invite');

  // `next` viene de la URL: solo aceptamos rutas internas para que nadie use
  // el login como redirector abierto hacia un sitio de phishing.
  const raw = searchParams.get('next') ?? '/inicio';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/inicio';

  if (!code) {
    return NextResponse.redirect(`${origin}/entrar?error=sin_codigo`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/entrar?error=${encodeURIComponent(error.message)}`);
  }

  // Si venía de un enlace de invitación, únelo a la familia que lo invitó.
  if (invite) {
    const { error: inviteError } = await supabase.rpc('accept_family_invite', { p_token: invite });
    if (inviteError) {
      return NextResponse.redirect(`${origin}/inicio?invitacion=vencida`);
    }
    return NextResponse.redirect(`${origin}/inicio?invitacion=ok`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
