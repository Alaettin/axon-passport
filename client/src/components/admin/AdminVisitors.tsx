import { useState, useEffect } from 'react';
import {
  cn, Eingabe, Feld, Fehlerhinweis, Flaeche, Knopf, Kopfzelle, Monowert, Reihe, Tabellenflaeche, Ueberschrift, Zelle, Zustand,
} from '../../bausteine/basis';
import { Auswahlliste } from '../../bausteine/auswahl';
import { Blaetterleiste, useBlaettern } from '../../bausteine/blaettern';
import { Rueckfrage } from '../../bausteine/dialog';
import { Symbolknopf, Symbolreihe } from '../../bausteine/symbole';
import { api } from '../../services/api';
import type { Visitor, VisitorFull, Document, Contact } from '../../types';

const PLAETZE = 50;

const istMitglied = (v: Partial<Pick<Visitor, 'axon_community'>>) => String(v.axon_community) === '1';

const FELDER = [
  'name', 'company', 'position', 'address', 'email', 'phone', 'website', 'notes',
  'weather_enabled', 'news_enabled', 'axon_community',
] as const;

/** Formularwerte aus dem geladenen Besucher. Auch Grundlage fuer "ungespeichert". */
function ausgangswerte(visitor: VisitorFull): Partial<Visitor> {
  return {
    name: visitor.name || '',
    company: visitor.company || '',
    position: visitor.position || '',
    address: visitor.address || '',
    email: visitor.email || '',
    phone: visitor.phone || '',
    website: visitor.website || '',
    notes: visitor.notes || '',
    weather_enabled: String(visitor.weather_enabled ?? '1'),
    news_enabled: String(visitor.news_enabled ?? '1'),
    axon_community: String(visitor.axon_community ?? '0'),
  };
}

function gleicheMenge(a: Set<number>, b: number[]): boolean {
  return a.size === b.length && b.every((id) => a.has(id));
}

export default function AdminVisitors() {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorFull | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editData, setEditData] = useState<Partial<Visitor>>({});
  const [allDocuments, setAllDocuments] = useState<Document[]>([]);
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<number>>(new Set());
  const [selectedContactIds, setSelectedContactIds] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [nurCommunity, setNurCommunity] = useState(false);
  // Im Community-Filter nach festem Index, damit die Liste die Platzbelegung zeigt.
  const gefiltert = nurCommunity
    ? visitors.filter(istMitglied).sort((a, b) => (a.axon_community_index ?? 999) - (b.axon_community_index ?? 999))
    : visitors;
  const { seite, zuSeite, sichtbar, gesamt } = useBlaettern(gefiltert);

  useEffect(() => { loadVisitors(); }, []);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 4000);
    return () => clearTimeout(t);
  }, [saved]);

  async function loadVisitors() {
    try {
      const result = await api.adminGetVisitors(search || undefined);
      setVisitors(result.visitors);
    } catch (err) {
      console.error(err);
      setError('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch() {
    zuSeite(1);
    setLoading(true);
    await loadVisitors();
  }

  async function openDetail(id: string) {
    try {
      const [visitor, docsResult, contactsResult] = await Promise.all([
        api.getVisitor(id),
        api.adminGetDocuments(),
        api.adminGetContacts(),
      ]);
      setSelectedVisitor(visitor);
      setAllDocuments(docsResult.documents);
      setAllContacts(contactsResult.contacts);
      setSelectedDocIds(new Set(visitor.documents.map(d => d.id)));
      setSelectedContactIds(new Set(visitor.contacts.map(c => c.id)));
      setEditData(ausgangswerte(visitor));
    } catch (err) {
      console.error(err);
      setError('Fehler beim Laden des Besuchers.');
    }
  }

  function toggleDoc(id: number) {
    setSelectedDocIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleContact(id: number) {
    setSelectedContactIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function handleSave() {
    if (!selectedVisitor) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await api.adminUpdateVisitor(selectedVisitor.id, editData);
      await api.saveSelections(selectedVisitor.id, [...selectedDocIds], [...selectedContactIds]);
      await openDetail(selectedVisitor.id);
      setSaved(true);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error && err.message ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteVisitor(deleteTarget.id);
      setDeleteTarget(null);
      setSelectedVisitor(null);
      setLoading(true);
      await loadVisitors();
    } catch (err) {
      console.error(err);
      setError('Fehler beim Löschen.');
    } finally {
      setDeleting(false);
    }
  }

  function updateField(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setEditData(prev => ({ ...prev, [field]: e.target.value }));
  }

  const text = (field: keyof Visitor) => ({
    value: (editData[field] as string) || '',
    onChange: updateField(field),
  });

  const loeschDialog = (
    <Rueckfrage
      offen={deleteTarget !== null}
      aufOffen={(o) => { if (!o) setDeleteTarget(null); }}
      titel="Besucher löschen"
      bestaetigenText="Löschen"
      art="gefahr"
      laeuft={deleting}
      aufBestaetigen={handleDeleteConfirm}
    >
      <p>„{deleteTarget?.name || deleteTarget?.id}“ wird unwiderruflich gelöscht, mit Avatar und Visitenkarte.</p>
    </Rueckfrage>
  );

  // Detail view
  if (selectedVisitor) {
    // Abgeleitet aus geladenem Stand und Formular, nicht nachgehalten.
    const start = ausgangswerte(selectedVisitor);
    const ungespeichert =
      FELDER.some((f) => String(editData[f] ?? '') !== String(start[f] ?? '')) ||
      !gleicheMenge(selectedDocIds, selectedVisitor.documents.map((d) => d.id)) ||
      !gleicheMenge(selectedContactIds, selectedVisitor.contacts.map((c) => c.id));

    return (
      <>
        <Knopf
          art="still"
          className="-ml-3 self-start"
          onClick={() => { setSelectedVisitor(null); setSaved(false); setError(null); loadVisitors(); }}
        >
          ← Alle Besucher
        </Knopf>

        <div className="flex flex-col gap-2">
          <Ueberschrift>{selectedVisitor.name || selectedVisitor.id}</Ueberschrift>
          <span className="text-text-hinweis"><Monowert wert={selectedVisitor.id} /></span>
        </div>

        {(selectedVisitor.avatar_path || selectedVisitor.business_card_path) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {selectedVisitor.avatar_path && (
              <Bild titel="Avatar" src={`/api/storage/avatars/${selectedVisitor.id}.png`} />
            )}
            {selectedVisitor.business_card_path && (
              <Bild titel="Visitenkarte" src={`/api/storage/business-cards/${selectedVisitor.id}.jpg`} />
            )}
          </div>
        )}

        <Flaeche>
          <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Stammdaten</h2>
          <div className="grid gap-4.5 border-t border-linie p-6 sm:grid-cols-2 sm:px-8">
            <Eingabe titel="Name" {...text('name')} />
            <Eingabe titel="Firma" {...text('company')} />
            <Eingabe titel="Position" {...text('position')} />
            <Eingabe titel="E-Mail" type="email" {...text('email')} />
            <Eingabe titel="Telefon" type="tel" {...text('phone')} />
            <Eingabe titel="Website" {...text('website')} />
            <Eingabe titel="Adresse" className="sm:col-span-2" {...text('address')} />
            <label className="flex flex-col gap-2 text-[13px] font-semibold sm:col-span-2">
              Notizen
              <textarea
                value={(editData.notes as string) || ''}
                onChange={updateField('notes')}
                rows={3}
                className="w-full resize-none rounded-none border border-linie-feld bg-flaeche px-3 py-2.5 text-[15px] font-normal text-text"
              />
            </label>
          </div>
        </Flaeche>

        <Flaeche>
          <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Zusatzdaten im Connector</h2>
          <Schalter
            an={editData.weather_enabled !== '0' && editData.weather_enabled !== 0}
            aufWechsel={(an) => setEditData(prev => ({ ...prev, weather_enabled: an ? '1' : '0' }))}
            titel="Wetter"
            text="Wetter für die Adresse dieses Besuchers abrufen"
          />
          <Schalter
            an={editData.news_enabled !== '0' && editData.news_enabled !== 0}
            aufWechsel={(an) => setEditData(prev => ({ ...prev, news_enabled: an ? '1' : '0' }))}
            titel="News"
            text="Die fünf wichtigsten lokalen Nachrichten für seinen Standort"
          />
        </Flaeche>

        <Flaeche>
          <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Hierarchie im Connector</h2>
          <Schalter
            an={editData.axon_community === '1' || editData.axon_community === 1}
            aufWechsel={(an) => setEditData(prev => ({ ...prev, axon_community: an ? '1' : '0' }))}
            titel="AxonCommunity"
            text={
              'Ebene 1 meldet AxonCommunity statt Asset' + (
                !istMitglied(editData) ? ''
                  : istMitglied(selectedVisitor) && selectedVisitor.axon_community_index
                    ? ` · Index ${selectedVisitor.axon_community_index} von ${PLAETZE}`
                    : ' · Index wird beim Speichern vergeben'
              )
            }
          />
        </Flaeche>

        <Auswahlliste
          titel="Dokumente"
          punkte={allDocuments.filter(d => d.active && d.axon !== '1').map(d => ({ id: d.id, titel: d.name, unter: d.category ?? undefined }))}
          gewaehlt={new Set([...selectedDocIds].filter(id => allDocuments.some(d => d.id === id && d.axon !== '1')))}
          aufWechsel={toggleDoc}
          leerText="Keine aktiven Dokumente."
        />

        {/* AXON-Dokumente: nur hier zuweisbar, nicht in der Erfassung. Gleiche Auswahl, eigene Liste. */}
        <Auswahlliste
          titel="AXON-Dokumente"
          punkte={allDocuments
            .filter(d => d.active && d.axon === '1')
            .sort((a, b) => (a.axon_index ?? 999) - (b.axon_index ?? 999))
            .map(d => ({
              id: d.id,
              titel: d.name,
              unter: [d.axon_index ? `Index ${d.axon_index}` : null, d.category].filter(Boolean).join(' · ') || undefined,
            }))}
          gewaehlt={new Set([...selectedDocIds].filter(id => allDocuments.some(d => d.id === id && d.axon === '1')))}
          aufWechsel={toggleDoc}
          leerText="Keine aktiven AXON-Dokumente."
        />

        <Auswahlliste
          titel="Ansprechpartner"
          punkte={allContacts.filter(c => c.active).map(c => ({
            id: c.id,
            titel: c.name,
            unter: [c.company, c.role].filter(Boolean).join(' · ') || undefined,
          }))}
          gewaehlt={selectedContactIds}
          aufWechsel={toggleContact}
          leerText="Keine aktiven Ansprechpartner."
        />

        {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

        <div className="flex flex-wrap items-center justify-between gap-3 max-sm:flex-col-reverse max-sm:items-stretch">
          <Knopf art="rand" onClick={() => setDeleteTarget({ id: selectedVisitor.id, name: selectedVisitor.name })}>
            Besucher löschen
          </Knopf>
          <div className="flex flex-wrap items-center justify-end gap-4 max-sm:flex-col-reverse max-sm:items-stretch">
            {/* role="status" meldet beides auch Bildschirmlesern. */}
            <span role="status" className="text-sm font-semibold max-sm:text-center">
              {saved && !ungespeichert && <span className="text-primaer-dunkel">Änderungen gespeichert.</span>}
              {ungespeichert && <span className="text-text-hinweis">Nicht gespeicherte Änderungen</span>}
            </span>
            <Knopf onClick={handleSave} laedt={saving} disabled={!ungespeichert}>Speichern</Knopf>
          </div>
        </div>

        {loeschDialog}
      </>
    );
  }

  // List view
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Ueberschrift>Besucher</Ueberschrift>
        {!loading && (
          <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase tabular-nums">
            {gefiltert.length} {gefiltert.length === 1 ? 'Eintrag' : 'Einträge'}
            {nurCommunity && ` · ${gefiltert.length} von ${PLAETZE} Plätzen belegt`}
          </span>
        )}
      </div>

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      <form onSubmit={(e) => { e.preventDefault(); handleSearch(); }} className="flex gap-3" role="search">
        <Feld
          type="search"
          aria-label="Besucher suchen"
          placeholder="Name, Firma oder ID suchen"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Knopf type="submit" art="rand">Suchen</Knopf>
      </form>

      {/* Filter auf die geladene Liste, wie die Segment-Umschalter in der Erfassung. */}
      <div role="group" aria-label="Besucher filtern" className="flex self-start rounded-full border border-linie-feld bg-flaeche p-1">
        {([
          [false, 'Alle'],
          [true, 'Nur AxonCommunity'],
        ] as const).map(([wert, text]) => (
          <button
            key={text}
            type="button"
            aria-pressed={nurCommunity === wert}
            onClick={() => { setNurCommunity(wert); zuSeite(1); }}
            className={cn(
              'h-9 rounded-full px-5 text-sm font-semibold transition-colors',
              nurCommunity === wert ? 'bg-text text-white' : 'text-text-hinweis hover:text-text',
            )}
          >
            {text}
          </button>
        ))}
      </div>

      <Zustand
        laedt={loading}
        fehler={null}
        leer={gefiltert.length === 0}
        leerText={search ? 'Keine Besucher gefunden.' : nurCommunity ? 'Keine AxonCommunity-Mitglieder.' : 'Noch keine Besucher erfasst.'}
      >
        <Tabellenflaeche>
          <table className="w-full border-collapse text-sm max-sm:block sm:min-w-[720px]">
            <thead className="max-sm:hidden">
              <tr>
                <Kopfzelle className="sm:w-16">Index</Kopfzelle>
                <Kopfzelle>Besucher</Kopfzelle>
                <Kopfzelle>Firma</Kopfzelle>
                <Kopfzelle>E-Mail</Kopfzelle>
                <Kopfzelle>Erfasst</Kopfzelle>
                <Kopfzelle className="text-right sm:w-px"><span className="sr-only">Aktionen</span></Kopfzelle>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {sichtbar.map(v => (
                <Reihe key={v.id} className="sm:hover:bg-grund">
                  <Zelle titel="Index" className="font-mono text-xs text-text-hinweis tabular-nums">
                    {istMitglied(v) && v.axon_community_index ? v.axon_community_index : '–'}
                  </Zelle>
                  <Zelle>
                    <button type="button" onClick={() => openDetail(v.id)} className="flex min-w-0 items-center gap-3 text-left">
                      {v.avatar_path ? (
                        <img src={`/api/storage/avatars/${v.id}.png`} alt="" className="size-9 shrink-0 object-cover" />
                      ) : (
                        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center bg-grund text-xs font-bold text-text-hinweis">
                          {(v.name || v.id).charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{v.name || 'Ohne Namen'}</span>
                        <code className="truncate font-mono text-xs text-text-hinweis">{v.id}</code>
                      </span>
                    </button>
                  </Zelle>
                  <Zelle titel="Firma" className="text-text-zweit">{v.company || '–'}</Zelle>
                  <Zelle titel="E-Mail" className="text-text-zweit">{v.email || '–'}</Zelle>
                  <Zelle titel="Erfasst" className="text-text-zweit tabular-nums">
                    {v.created_at ? new Date(v.created_at).toLocaleDateString('de-DE') : '–'}
                  </Zelle>
                  <Zelle className="text-right">
                    <Symbolreihe>
                      <Symbolknopf symbol="oeffnen" beschriftung="Öffnen" onClick={() => openDetail(v.id)} />
                    </Symbolreihe>
                  </Zelle>
                </Reihe>
              ))}
            </tbody>
          </table>
        </Tabellenflaeche>
        <Blaetterleiste seite={seite} gesamt={gesamt} aufSeite={zuSeite} />
      </Zustand>
    </>
  );
}

function Bild({ titel, src }: { titel: string; src: string }) {
  return (
    <Flaeche className="flex flex-col gap-3 p-4">
      <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase">{titel}</span>
      <img src={src} alt={titel} className="w-full" />
    </Flaeche>
  );
}

/** Ein-Aus-Schalter als ganze Zeile. */
function Schalter({ an, aufWechsel, titel, text }: { an: boolean; aufWechsel: (an: boolean) => void; titel: string; text: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={an}
      onClick={() => aufWechsel(!an)}
      className="flex w-full items-center justify-between gap-4 border-t border-linie px-6 py-4 text-left sm:px-8"
    >
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold">{titel}</span>
        <span className="text-[13px] text-text-hinweis">{text}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${an ? 'bg-primaer' : 'bg-linie-feld'}`}
      >
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] ${an ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}
