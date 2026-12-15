import type { Database } from 'sql.js';
import { PLATZ, freierPlatz, verdichten } from './plaetze.js';

export function initializeDatabase(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS visitors (
      id TEXT PRIMARY KEY,
      name TEXT,
      company TEXT,
      position TEXT,
      address TEXT,
      email TEXT,
      phone TEXT,
      website TEXT,
      business_card_path TEXT,
      avatar_path TEXT,
      avatar_prompt TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT (datetime('now')),
      updated_at DATETIME DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      category TEXT,
      active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company TEXT,
      role TEXT,
      email TEXT,
      phone TEXT,
      website TEXT,
      linkedin TEXT,
      notes TEXT,
      photo_path TEXT,
      active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS visitor_documents (
      visitor_id TEXT NOT NULL,
      document_id INTEGER NOT NULL,
      PRIMARY KEY (visitor_id, document_id),
      FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS visitor_contacts (
      visitor_id TEXT NOT NULL,
      contact_id INTEGER NOT NULL,
      PRIMARY KEY (visitor_id, contact_id),
      FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS avatar_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      label TEXT NOT NULL,
      prompt_value TEXT NOT NULL,
      active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0
    )
  `);

  // Backoffice-Nutzer. Alle sind Admins, eine Rollenspalte gibt es deshalb nicht.
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT (datetime('now')),
      last_login_at DATETIME
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // Default settings
  const defaults: [string, string][] = [
    ['ocr_timeout', '30'],
    ['avatar_timeout', '60'],
    ['avatar_download_timeout', '30'],
    ['weather_cache_minutes', '30'],
    ['news_cache_minutes', '30'],
  ];
  for (const [key, value] of defaults) {
    db.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }

  // Migrations: add columns if they don't exist yet
  const migrations: [string, string][] = [
    ['contacts', 'company'],
    ['contacts', 'website'],
    ['contacts', 'linkedin'],
    ['contacts', 'notes'],
    ['visitors', 'weather_enabled'],
    ['visitors', 'news_enabled'],
    ['visitors', 'axon_community'],
    ['documents', 'axon'],
  ];
  for (const [table, column] of migrations) {
    try {
      db.run(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`);
    } catch {
      // Column already exists, ignore
    }
  }

  // Feste Plaetze (Index 1..50) fuer AxonCommunity-Mitglieder und AXON-Dokumente
  for (const { tabelle, spalte } of Object.values(PLATZ)) {
    try {
      db.run(`ALTER TABLE ${tabelle} ADD COLUMN ${spalte} INTEGER`);
    } catch {
      // Column already exists, ignore
    }
  }
  // Bestand ohne Index belegen, in der Reihenfolge der frueheren Durchzaehlung, damit
  // vorhandene Zuordnungen in Axon Core weiter stimmen.
  const ohneIndex: [(typeof PLATZ)[keyof typeof PLATZ], string][] = [
    [PLATZ.community, "SELECT id FROM visitors WHERE axon_community = '1' AND axon_community_index IS NULL ORDER BY created_at, id"],
    [PLATZ.axonDokument, "SELECT id FROM documents WHERE COALESCE(axon, '') = '1' AND active = 1 AND axon_index IS NULL ORDER BY sort_order, name"],
  ];
  // Nur aktive AXON-Dokumente belegen einen Platz.
  db.run("UPDATE documents SET axon_index = NULL WHERE axon_index IS NOT NULL AND (COALESCE(axon, '') <> '1' OR active <> 1)");
  for (const [platz, sql] of ohneIndex) {
    verdichten(db, platz);
    const result = db.exec(sql);
    for (const [id] of result.length > 0 ? result[0].values : []) {
      const n = freierPlatz(db, platz);
      if (n === null) break;
      db.run(`UPDATE ${platz.tabelle} SET ${platz.spalte} = ? WHERE id = ?`, [n, id]);
    }
  }

  // Set defaults for feature flags (NULL → 1)
  db.run("UPDATE visitors SET weather_enabled = '1' WHERE weather_enabled IS NULL");
  db.run("UPDATE visitors SET news_enabled = '1' WHERE news_enabled IS NULL");

  // Weather cache table
  db.run(`
    CREATE TABLE IF NOT EXISTS weather_cache (
      address TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      fetched_at DATETIME DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS news_cache (
      city TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      fetched_at DATETIME DEFAULT (datetime('now'))
    )
  `);
}
