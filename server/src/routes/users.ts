import { Router, type Response } from 'express';
import {
  UserError, aendereName, legeUserAn, listeUsers, loescheUser, setzeAktiv, setzePasswort,
} from '../services/users.js';

// Backoffice-Nutzer. Haengt hinter requireAuth, res.locals.userId ist gesetzt.
const router = Router();

function fehler(res: Response, err: unknown, was: string) {
  if (err instanceof UserError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(`Users ${was} error:`, err);
  res.status(500).json({ error: 'Internal server error' });
}

router.get('/api/users', async (_req, res) => {
  try {
    res.json({ users: await listeUsers() });
  } catch (err) {
    fehler(res, err, 'list');
  }
});

router.post('/api/users', async (req, res) => {
  try {
    const { name, email } = req.body ?? {};
    const ergebnis = await legeUserAn({ name: String(name ?? ''), email: String(email ?? '') });
    res.status(201).json({ ...ergebnis.user, startpasswort: ergebnis.startpasswort });
  } catch (err) {
    fehler(res, err, 'create');
  }
});

router.patch('/api/users/:id', async (req, res) => {
  try {
    res.json(await aendereName(req.params.id, String(req.body?.name ?? '')));
  } catch (err) {
    fehler(res, err, 'update');
  }
});

router.post('/api/users/:id/passwort', async (req, res) => {
  try {
    const wunsch = req.body?.passwort;
    const gewaehlt = typeof wunsch === 'string' && wunsch !== '' ? wunsch : undefined;
    res.json({ startpasswort: await setzePasswort(req.params.id, gewaehlt) });
  } catch (err) {
    fehler(res, err, 'password');
  }
});

router.post('/api/users/:id/aktiv', async (req, res) => {
  try {
    const aktiv = req.body?.aktiv;
    if (typeof aktiv !== 'boolean') {
      res.status(400).json({ error: 'Feld aktiv muss true oder false sein.' });
      return;
    }
    res.json(await setzeAktiv(req.params.id, aktiv));
  } catch (err) {
    fehler(res, err, 'active');
  }
});

router.delete('/api/users/:id', async (req, res) => {
  try {
    await loescheUser(req.params.id, res.locals.userId as string);
    res.status(204).end();
  } catch (err) {
    fehler(res, err, 'delete');
  }
});

export default router;
