import crypto from 'crypto';
import { getDb, withDb } from '../db/index.js';
import { MIN_PASSWORTLAENGE, erzeugeStartpasswort, hashePasswort, normalisiereEmail } from '../auth/passwort.js';

/**
 * Backoffice-Nutzer, nach den Regeln der NAMUR-App, aber nur mit der Rolle Admin.
 *
 * - Der letzte aktive Nutzer laesst sich nicht deaktivieren, sonst sperrt man sich aus.
 * - Sich selbst loeschen geht nicht. Damit bleibt immer ein Nutzer uebrig.
 */

export interface AppUser {
  id: string;
  name: string;
  email: string;
  active: boolean;
  created_at: string;
  last_login_at: string | null;
}

interface UserRow extends AppUser {
  password_hash: string;
}

export class UserError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function zeilen(result: { columns: string[]; values: unknown[][] }[]): Record<string, unknown>[] {
  if (result.length === 0) return [];
  const { columns, values } = result[0];
  return values.map((row) => Object.fromEntries(columns.map((c, i) => [c, row[i]])));
}

function alsRow(r: Record<string, unknown>): UserRow {
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    password_hash: r.password_hash as string,
    active: r.active === 1 || r.active === '1',
    created_at: r.created_at as string,
    last_login_at: (r.last_login_at as string | null) ?? null,
  };
}

export function oeffentlich({ password_hash: _, ...rest }: UserRow): AppUser {
  return rest;
}

export async function findeUser(id: string): Promise<UserRow | null> {
  const db = await getDb();
  const r = zeilen(db.exec('SELECT * FROM users WHERE id = ?', [id]))[0];
  return r ? alsRow(r) : null;
}

export async function findeUserPerEmail(email: string): Promise<UserRow | null> {
  const db = await getDb();
  const r = zeilen(db.exec('SELECT * FROM users WHERE email = ?', [normalisiereEmail(email)]))[0];
  return r ? alsRow(r) : null;
}

export async function listeUsers(): Promise<AppUser[]> {
  const db = await getDb();
  return zeilen(db.exec('SELECT * FROM users ORDER BY name COLLATE NOCASE')).map((r) => oeffentlich(alsRow(r)));
}

export async function anzahlUsers(): Promise<number> {
  const db = await getDb();
  return Number(db.exec('SELECT COUNT(*) FROM users')[0].values[0][0]);
}

function pruefeEmail(email: string): string {
  const e = normalisiereEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new UserError(400, 'Die E-Mail-Adresse ist ungültig.');
  return e;
}

function pruefeName(name: string): string {
  const n = name.trim();
  if (n === '') throw new UserError(400, 'Der Name fehlt.');
  if (n.length > 200) throw new UserError(400, 'Der Name ist zu lang.');
  return n;
}

function pruefePasswortWunsch(passwort: string): string {
  if (passwort.length < MIN_PASSWORTLAENGE) {
    throw new UserError(400, `Das Passwort braucht mindestens ${MIN_PASSWORTLAENGE} Zeichen.`);
  }
  return passwort;
}

/** Legt einen Nutzer an. Ohne `passwort` wird eines erzeugt und einmal zurueckgegeben. */
export async function legeUserAn(
  eingabe: { name: string; email: string; passwort?: string },
): Promise<{ user: AppUser; startpasswort: string }> {
  const name = pruefeName(eingabe.name);
  const email = pruefeEmail(eingabe.email);
  if (await findeUserPerEmail(email)) throw new UserError(409, 'Diese E-Mail-Adresse ist schon vergeben.');
  const startpasswort = eingabe.passwort !== undefined ? pruefePasswortWunsch(eingabe.passwort) : erzeugeStartpasswort();
  const id = crypto.randomUUID();
  const hash = await hashePasswort(startpasswort);
  await withDb((db) => {
    db.run('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)', [id, name, email, hash]);
  });
  return { user: oeffentlich((await findeUser(id))!), startpasswort };
}

export async function aendereName(id: string, name: string): Promise<AppUser> {
  const n = pruefeName(name);
  if (!(await findeUser(id))) throw new UserError(404, 'Nutzer nicht gefunden.');
  await withDb((db) => db.run('UPDATE users SET name = ? WHERE id = ?', [n, id]));
  return oeffentlich((await findeUser(id))!);
}

export async function setzePasswort(id: string, wunsch?: string): Promise<string> {
  if (!(await findeUser(id))) throw new UserError(404, 'Nutzer nicht gefunden.');
  const passwort = wunsch !== undefined ? pruefePasswortWunsch(wunsch) : erzeugeStartpasswort();
  const hash = await hashePasswort(passwort);
  await withDb((db) => db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]));
  return passwort;
}

export async function setzeAktiv(id: string, aktiv: boolean): Promise<AppUser> {
  const user = await findeUser(id);
  if (!user) throw new UserError(404, 'Nutzer nicht gefunden.');
  if (!aktiv && user.active) {
    const db = await getDb();
    const aktive = Number(db.exec('SELECT COUNT(*) FROM users WHERE active = 1')[0].values[0][0]);
    if (aktive <= 1) throw new UserError(409, 'Der letzte aktive Nutzer kann nicht deaktiviert werden.');
  }
  await withDb((db) => db.run('UPDATE users SET active = ? WHERE id = ?', [aktiv ? 1 : 0, id]));
  return oeffentlich((await findeUser(id))!);
}

export async function loescheUser(id: string, ausfuehrenderId: string): Promise<void> {
  if (id === ausfuehrenderId) throw new UserError(409, 'Das eigene Konto kann nicht gelöscht werden.');
  if (!(await findeUser(id))) throw new UserError(404, 'Nutzer nicht gefunden.');
  await withDb((db) => db.run('DELETE FROM users WHERE id = ?', [id]));
}

export async function merkeAnmeldung(id: string): Promise<void> {
  await withDb((db) => db.run("UPDATE users SET last_login_at = datetime('now') WHERE id = ?", [id]));
}

/**
 * Erster Admin aus ADMIN_EMAIL und ADMIN_PASSWORD, nur bei leerer Tabelle.
 * Zur Laufzeit gelesen, also nach dotenv.
 */
export async function legeStartAdminAn(): Promise<void> {
  if ((await anzahlUsers()) > 0) return;
  const email = process.env.ADMIN_EMAIL;
  const passwort = process.env.ADMIN_PASSWORD;
  if (!email || !passwort) {
    console.warn('WARNUNG: Keine Nutzer vorhanden und ADMIN_EMAIL/ADMIN_PASSWORD nicht gesetzt, niemand kann sich anmelden.');
    return;
  }
  const { user } = await legeUserAn({ name: email.split('@')[0], email, passwort });
  console.log(`Start-Admin angelegt: ${user.email}`);
}
