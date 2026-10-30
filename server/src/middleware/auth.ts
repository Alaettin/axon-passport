import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { pruefePasswort, pruefeInsLeere } from '../auth/passwort.js';
import { findeUser, findeUserPerEmail, merkeAnmeldung } from '../services/users.js';

interface Session {
  userId: string;
  createdAt: number;
}

const SESSION_TTL = 24 * 60 * 60 * 1000; // 24h
const sessions = new Map<string, Session>();

// Cleanup expired sessions
function cleanupSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (now - session.createdAt > SESSION_TTL) {
      sessions.delete(token);
    }
  }
}

function sessionAus(req: Request): Session | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.substring(7);
  const session = sessions.get(token);
  if (!session || Date.now() - session.createdAt > SESSION_TTL) {
    sessions.delete(token);
    return null;
  }
  return session;
}

// Auth middleware: rejects without valid token. Der Nutzer wird bei jeder Anfrage
// nachgeschlagen, ein deaktivierter oder geloeschter ist damit sofort draussen.
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = sessionAus(req);
    const user = session ? await findeUser(session.userId) : null;
    if (!user || !user.active) {
      res.status(401).json({ error: 'Nicht angemeldet' });
      return;
    }
    res.locals.userId = user.id;
    next();
  } catch (err) {
    next(err);
  }
}

// Auth routes (login, logout, me)
export const authRouter = Router();

const FALSCH = 'E-Mail oder Passwort ist nicht korrekt.';

authRouter.post('/api/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      res.status(400).json({ error: 'E-Mail und Passwort erforderlich' });
      return;
    }

    // Eine Meldung fuer jeden Fall: weder unbekannte E-Mail noch deaktiviertes Konto verraten.
    const user = await findeUserPerEmail(email);
    const ok = user ? await pruefePasswort(user.password_hash, password) : await pruefeInsLeere(password);
    if (!user || !ok || !user.active) {
      res.status(401).json({ error: FALSCH });
      return;
    }

    cleanupSessions();
    const token = crypto.randomUUID();
    sessions.set(token, { userId: user.id, createdAt: Date.now() });
    await merkeAnmeldung(user.id);

    res.json({ token, id: user.id, name: user.name, email: user.email });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Interner Serverfehler' });
  }
});

authRouter.post('/api/logout', (req: Request, res: Response) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    sessions.delete(header.substring(7));
  }
  res.json({ success: true });
});

authRouter.get('/api/me', async (req: Request, res: Response) => {
  const session = sessionAus(req);
  const user = session ? await findeUser(session.userId) : null;
  if (!user || !user.active) {
    res.status(401).json({ error: 'Nicht angemeldet' });
    return;
  }
  res.json({ id: user.id, name: user.name, email: user.email });
});
