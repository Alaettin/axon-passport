import { useEffect, useState } from 'react';
import {
  Eingabe, Feld, Fehlerhinweis, Flaeche, Knopf, Kopfzelle, Markierung, Monowert, Reihe, Tabellenflaeche, Ueberschrift, Zelle, Zustand,
} from '../bausteine/basis';
import { Rueckfrage, Schaufenster } from '../bausteine/dialog';
import { api } from '../services/api';
import type { AppUser } from '../types';

const MIN_PASSWORT = 12;

/**
 * Backoffice-Nutzer, nach der Nutzerseite der NAMUR-App. Es gibt nur Admins, deshalb weder
 * Rolle noch Zuordnungen. Ein Startpasswort wird genau einmal angezeigt.
 */
export default function Nutzer() {
  const eigeneId = localStorage.getItem('auth_user_id');
  const [users, setUsers] = useState<AppUser[]>([]);
  const [laedt, setLaedt] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [legtAn, setLegtAn] = useState(false);
  const [startpasswort, setStartpasswort] = useState<{ email: string; wert: string } | null>(null);
  const [umbenennen, setUmbenennen] = useState<AppUser | null>(null);
  const [passwortFuer, setPasswortFuer] = useState<AppUser | null>(null);
  const [deaktivieren, setDeaktivieren] = useState<AppUser | null>(null);
  const [loeschen, setLoeschen] = useState<AppUser | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  async function laden() {
    try {
      setUsers((await api.getUsers()).users);
    } catch (err) {
      setFehler((err as Error).message);
    } finally {
      setLaedt(false);
    }
  }

  useEffect(() => { laden(); }, []);

  async function ausfuehren(aktion: () => Promise<unknown>, danach?: () => void) {
    setLaeuft(true);
    setFehler(null);
    try {
      await aktion();
      danach?.();
      await laden();
    } catch (err) {
      setFehler((err as Error).message);
    } finally {
      setLaeuft(false);
    }
  }

  async function anlegen(e: React.FormEvent) {
    e.preventDefault();
    setLegtAn(true);
    setFehler(null);
    try {
      const neu = await api.createUser({ name, email });
      setStartpasswort({ email: neu.email, wert: neu.startpasswort });
      setName('');
      setEmail('');
      await laden();
    } catch (err) {
      setFehler((err as Error).message);
    } finally {
      setLegtAn(false);
    }
  }

  return (
    <>
      <Ueberschrift>Nutzer</Ueberschrift>

      {fehler && <Fehlerhinweis>{fehler}</Fehlerhinweis>}

      {startpasswort && (
        <Flaeche className="flex flex-col gap-3 p-6 shadow-[inset_3px_0_0_var(--color-primaer)] sm:p-8">
          <h2 className="text-lg font-bold">Startpasswort für {startpasswort.email}</h2>
          <p className="text-[15px] text-text-zweit">
            Es wird nur jetzt angezeigt. Ändern geht jederzeit über „Passwort“.
          </p>
          <span className="text-base"><Monowert wert={startpasswort.wert} /></span>
          <Knopf art="rand" className="self-start" onClick={() => setStartpasswort(null)}>Erledigt</Knopf>
        </Flaeche>
      )}

      <Flaeche>
        <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Nutzer anlegen</h2>
        <form onSubmit={anlegen} className="grid gap-4.5 border-t border-linie p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:px-8">
          <Eingabe titel="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Eingabe titel="E-Mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Knopf type="submit" laedt={legtAn} disabled={!name.trim() || !email.trim()}>Anlegen</Knopf>
        </form>
      </Flaeche>

      <Zustand laedt={laedt} fehler={null} leer={users.length === 0} leerText="Noch keine Nutzer.">
        <Tabellenflaeche>
          <table className="w-full border-collapse text-sm max-sm:block sm:min-w-[760px]">
            <thead className="max-sm:hidden">
              <tr>
                <Kopfzelle>Name</Kopfzelle>
                <Kopfzelle>E-Mail</Kopfzelle>
                <Kopfzelle>Status</Kopfzelle>
                <Kopfzelle>Letzte Anmeldung</Kopfzelle>
                <Kopfzelle className="text-right"><span className="sr-only">Aktionen</span></Kopfzelle>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {users.map((u) => {
                const ich = u.id === eigeneId;
                return (
                  <Reihe key={u.id}>
                    <Zelle className="font-semibold">
                      {u.name}
                      {ich && <span className="ml-2 text-xs font-medium text-text-hinweis">(Sie)</span>}
                    </Zelle>
                    <Zelle titel="E-Mail" className="text-text-zweit">{u.email}</Zelle>
                    <Zelle titel="Status">
                      {u.active ? <Markierung text="Aktiv" /> : <Markierung text="Deaktiviert" farbe="var(--color-text-hinweis)" />}
                    </Zelle>
                    <Zelle titel="Letzte Anmeldung" className="text-text-zweit tabular-nums">
                      {u.last_login_at ? new Date(`${u.last_login_at.replace(' ', 'T')}Z`).toLocaleString('de-DE') : 'Noch nie'}
                    </Zelle>
                    <Zelle className="text-right">
                      <span className="flex flex-wrap justify-end gap-2">
                        <Knopf art="still" className="h-8 px-3 text-[13px]" onClick={() => setUmbenennen(u)}>Umbenennen</Knopf>
                        <Knopf art="still" className="h-8 px-3 text-[13px]" onClick={() => setPasswortFuer(u)}>Passwort</Knopf>
                        {u.active ? (
                          <Knopf art="still" className="h-8 px-3 text-[13px]" onClick={() => setDeaktivieren(u)}>Deaktivieren</Knopf>
                        ) : (
                          <Knopf art="still" className="h-8 px-3 text-[13px]" disabled={laeuft}
                            onClick={() => ausfuehren(() => api.setUserActive(u.id, true))}>Aktivieren</Knopf>
                        )}
                        <Knopf art="still" className="h-8 px-3 text-[13px]" disabled={ich}
                          title={ich ? 'Das eigene Konto kann nicht gelöscht werden' : undefined}
                          onClick={() => setLoeschen(u)}>Löschen</Knopf>
                      </span>
                    </Zelle>
                  </Reihe>
                );
              })}
            </tbody>
          </table>
        </Tabellenflaeche>
      </Zustand>

      <Rueckfrage
        offen={deaktivieren !== null}
        aufOffen={(o) => { if (!o) setDeaktivieren(null); }}
        titel="Nutzer deaktivieren?"
        bestaetigenText="Deaktivieren"
        art="gefahr"
        laeuft={laeuft}
        aufBestaetigen={() => deaktivieren && ausfuehren(() => api.setUserActive(deaktivieren.id, false), () => setDeaktivieren(null))}
      >
        <p>{deaktivieren?.name} kann sich danach nicht mehr anmelden, eine laufende Sitzung endet sofort. Wieder aktivieren geht jederzeit.</p>
      </Rueckfrage>

      <Rueckfrage
        offen={loeschen !== null}
        aufOffen={(o) => { if (!o) setLoeschen(null); }}
        titel="Nutzer löschen?"
        bestaetigenText="Löschen"
        art="gefahr"
        laeuft={laeuft}
        aufBestaetigen={() => loeschen && ausfuehren(() => api.deleteUser(loeschen.id), () => setLoeschen(null))}
      >
        <p>{loeschen?.name} ({loeschen?.email}) wird endgültig gelöscht.</p>
      </Rueckfrage>

      <Umbenennen user={umbenennen} aufSchliessen={() => setUmbenennen(null)}
        aufSpeichern={(id, neu) => ausfuehren(() => api.renameUser(id, neu), () => setUmbenennen(null))} laeuft={laeuft} />

      <PasswortFenster user={passwortFuer} aufSchliessen={() => setPasswortFuer(null)} aufGeaendert={laden} />
    </>
  );
}

function Umbenennen({ user, aufSchliessen, aufSpeichern, laeuft }: {
  user: AppUser | null;
  aufSchliessen: () => void;
  aufSpeichern: (id: string, name: string) => void;
  laeuft: boolean;
}) {
  const [name, setName] = useState('');
  useEffect(() => { setName(user?.name ?? ''); }, [user]);
  return (
    <Schaufenster offen={user !== null} aufOffen={(o) => { if (!o) aufSchliessen(); }} titel="Umbenennen">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (user) aufSpeichern(user.id, name); }}>
        <Eingabe titel="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <div className="flex justify-end gap-3 max-sm:[&>*]:flex-1">
          <Knopf art="rand" onClick={aufSchliessen}>Abbrechen</Knopf>
          <Knopf type="submit" laedt={laeuft} disabled={!name.trim()}>Speichern</Knopf>
        </div>
      </form>
    </Schaufenster>
  );
}

/** Eigenes Passwort setzen oder eines erzeugen lassen; das Ergebnis steht einmal da. */
function PasswortFenster({ user, aufSchliessen, aufGeaendert }: {
  user: AppUser | null;
  aufSchliessen: () => void;
  aufGeaendert: () => void;
}) {
  const [wunsch, setWunsch] = useState('');
  const [ergebnis, setErgebnis] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => { setWunsch(''); setErgebnis(null); setFehler(null); }, [user]);

  async function setzen(eigenes: boolean) {
    if (!user) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api.setUserPassword(user.id, eigenes ? wunsch : undefined);
      setErgebnis(r.startpasswort);
      aufGeaendert();
    } catch (err) {
      setFehler((err as Error).message);
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <Schaufenster offen={user !== null} aufOffen={(o) => { if (!o) aufSchliessen(); }} titel={user ? `Passwort für ${user.name}` : 'Passwort'}>
      {ergebnis ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] text-text-zweit">Das neue Passwort gilt ab sofort. Es wird nur jetzt angezeigt.</p>
          <span className="text-base"><Monowert wert={ergebnis} /></span>
          <Knopf className="self-end" onClick={aufSchliessen}>Fertig</Knopf>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {fehler && <Fehlerhinweis>{fehler}</Fehlerhinweis>}
          <label className="flex flex-col gap-2 text-[13px] font-semibold">
            Neues Passwort (mindestens {MIN_PASSWORT} Zeichen)
            <Feld type="text" value={wunsch} onChange={(e) => setWunsch(e.target.value)} autoComplete="new-password" spellCheck={false} />
          </label>
          <div className="flex flex-wrap justify-end gap-3 max-sm:flex-col-reverse max-sm:[&>*]:w-full">
            <Knopf art="rand" laedt={laeuft} onClick={() => setzen(false)}>Neues erzeugen</Knopf>
            <Knopf laedt={laeuft} disabled={wunsch.length < MIN_PASSWORT} onClick={() => setzen(true)}>Setzen</Knopf>
          </div>
        </div>
      )}
    </Schaufenster>
  );
}
