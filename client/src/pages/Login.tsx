import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Feld, Fehlerhinweis, Knopf } from '../bausteine/basis';
import { AxonLogo, APP_NAME } from '../bausteine/logos';
import keyvisual from '../assets/keyvisual.webp';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Anmeldung fehlgeschlagen');
        return;
      }

      const data = await res.json();
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', data.name);
      localStorage.setItem('auth_user_id', data.id);
      navigate('/', { replace: true });
    } catch {
      setError('Verbindungsfehler. Bitte erneut versuchen.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-grund px-4 py-12">
      <img
        src={keyvisual}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full object-cover"
      />
      <main className="relative flex w-full max-w-[420px] flex-col gap-7 bg-flaeche p-6 shadow-[0_18px_48px_rgba(27,29,38,0.13)] sm:p-10">
        <div className="flex flex-col gap-5">
          <AxonLogo art="anmeldung" />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.14em] text-primaer-dunkel uppercase">{APP_NAME}</span>
            <h1 className="text-[32px] leading-tight font-bold tracking-[-0.02em]">Anmelden</h1>
          </div>
        </div>

        {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

        <form className="flex flex-col gap-4.5" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-2 text-[13px] font-semibold">
            E-Mail
            <Feld
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              autoComplete="username"
            />
          </label>
          <label className="flex flex-col gap-2 text-[13px] font-semibold">
            Passwort
            <Feld
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <Knopf type="submit" className="mt-1.5 h-12 text-base" laedt={loading} disabled={!email || !password}>
            {loading ? 'Wird geprüft …' : 'Anmelden'}
          </Knopf>
        </form>
      </main>
    </div>
  );
}
