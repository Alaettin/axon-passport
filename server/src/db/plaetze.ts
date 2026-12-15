import type { Database } from 'sql.js';

// Feste Plaetze fuer AxonCommunity-Mitglieder und AXON-Dokumente: /model liefert immer alle,
// damit in Axon Core nicht nachgemappt werden muss. Belegt sind immer 1..n ohne Luecke:
// neue Eintraege kommen ans Ende, nach dem Entfernen ruecken die folgenden nach (verdichten).
export const PLAETZE = 50;

export const PLATZ = {
  community: { tabelle: 'visitors', spalte: 'axon_community_index' },
  axonDokument: { tabelle: 'documents', spalte: 'axon_index' },
} as const;

/** Kleinster freier Index 1..PLAETZE oder null, wenn alle belegt sind. */
export function freierPlatz(db: Database, platz: (typeof PLATZ)[keyof typeof PLATZ]): number | null {
  const result = db.exec(`SELECT ${platz.spalte} FROM ${platz.tabelle} WHERE ${platz.spalte} IS NOT NULL`);
  const belegt = new Set(result.length > 0 ? result[0].values.map(r => Number(r[0])) : []);
  for (let n = 1; n <= PLAETZE; n++) {
    if (!belegt.has(n)) return n;
  }
  return null;
}

/** Nummeriert die belegten Plaetze in ihrer bisherigen Reihenfolge lueckenlos 1..n neu. */
export function verdichten(db: Database, platz: (typeof PLATZ)[keyof typeof PLATZ]): void {
  const result = db.exec(`SELECT id FROM ${platz.tabelle} WHERE ${platz.spalte} IS NOT NULL ORDER BY ${platz.spalte}, id`);
  const ids = result.length > 0 ? result[0].values.map(r => r[0]) : [];
  ids.forEach((id, i) => db.run(`UPDATE ${platz.tabelle} SET ${platz.spalte} = ? WHERE id = ?`, [i + 1, id]));
}
