import type { Database } from 'sql.js';

// Feste Plaetze fuer AxonCommunity-Mitglieder und AXON-Dokumente. Jeder Eintrag behaelt seinen
// Index, damit die Zuordnung in Axon Core nicht bei jedem neuen Eintrag verrutscht.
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
