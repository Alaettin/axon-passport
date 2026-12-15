import { useState, useEffect } from 'react';
import {
  Eingabe, Fehlerhinweis, Flaeche, Knopf, Kopfzelle, Markierung, Reihe, Tabellenflaeche, Ueberschrift, Zelle, Zustand, knopfKlassen,
} from '../../bausteine/basis';
import { Rueckfrage } from '../../bausteine/dialog';
import { Symbolknopf, Symbolreihe } from '../../bausteine/symbole';
import { api } from '../../services/api';
import type { Document } from '../../types';

/**
 * Dokumente und AXON-Dokumente: dieselbe Seite, getrennt ueber `art`.
 * AXON-Dokumente erscheinen im Connector als axon_<n> und nicht in der Erfassung.
 */
export default function AdminDocuments({ art = 'standard' }: { art?: 'standard' | 'axon' }) {
  const axon = art === 'axon';
  const wort = axon ? 'AXON-Dokument' : 'Dokument';
  const PLAETZE = 50;
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { loadDocuments(); }, []);

  async function loadDocuments() {
    try {
      const result = await api.adminGetDocuments(art);
      setDocuments(result.documents);
    } catch (err) {
      console.error(err);
      setError('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setFormName('');
    setFormCategory('');
    setFormFile(null);
    setEditingId(null);
    setShowForm(false);
  }

  function startEdit(doc: Document) {
    setFormName(doc.name);
    setFormCategory(doc.category || '');
    setFormFile(null);
    setEditingId(doc.id);
    setShowForm(true);
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        // Edit: only update name + category
        await api.adminUpdateDocument(editingId, { name: formName, category: formCategory });
      } else {
        // Create: file required
        if (!formFile) { setSaving(false); return; }
        await api.adminCreateDocument(formFile, formName || formFile.name, formCategory, axon);
      }
      resetForm();
      await loadDocuments();
    } catch (err) {
      console.error(err);
      // Volle Plaetze meldet der Server mit eigener Meldung (409).
      setError(err instanceof Error && err.message ? err.message : editingId ? 'Fehler beim Speichern.' : 'Fehler beim Hochladen.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(doc: Document) {
    try {
      await api.adminUpdateDocument(doc.id, { active: !doc.active });
      await loadDocuments();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteDocument(deleteTarget.id);
      setDeleteTarget(null);
      await loadDocuments();
    } catch (err) {
      console.error(err);
      setError('Fehler beim Löschen.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Ueberschrift>{wort}e</Ueberschrift>
          {axon && !loading && (
            <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase tabular-nums">
              {documents.filter(d => d.axon_index).length} von {PLAETZE} Plätzen belegt · gehen an alle AxonCommunity-Mitglieder
            </span>
          )}
        </div>
        <Knopf onClick={() => { resetForm(); setShowForm(!showForm); }}>{wort} hochladen</Knopf>
      </div>

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      {showForm && (
        <Flaeche className="flex flex-col gap-4.5 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{editingId ? `${wort} bearbeiten` : `Neues ${wort}`}</h2>
          {!editingId && (
            <div className="flex flex-wrap items-center gap-3">
              {/* Feld sr-only, das Label traegt das Aussehen: den Text des Browsers erreicht kein CSS. */}
              <label className={knopfKlassen('rand', 'cursor-pointer')}>
                Datei auswählen
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFormFile(f);
                    if (f && !formName) setFormName(f.name.replace(/\.[^.]+$/, ''));
                  }}
                  className="sr-only"
                />
              </label>
              <span className="min-w-0 truncate text-sm text-text-zweit">{formFile ? formFile.name : 'Keine Datei gewählt'}</span>
            </div>
          )}
          <div className="grid gap-4.5 sm:grid-cols-2">
            <Eingabe titel="Anzeigename" value={formName} onChange={(e) => setFormName(e.target.value)} />
            <Eingabe
              titel="Kategorie (optional)"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              placeholder="z. B. Produktinfo, Datenblatt"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-3 max-sm:[&>*]:flex-1">
            <Knopf art="rand" onClick={resetForm}>Abbrechen</Knopf>
            <Knopf onClick={handleSubmit} laedt={saving} disabled={!editingId && !formFile}>
              {editingId ? 'Speichern' : 'Hochladen'}
            </Knopf>
          </div>
        </Flaeche>
      )}

      <Zustand laedt={loading} fehler={null} leer={documents.length === 0} leerText={`Noch keine ${wort}e hochgeladen.`}>
        <Tabellenflaeche>
          <table className="w-full border-collapse text-sm max-sm:block sm:min-w-[680px]">
            <thead className="max-sm:hidden">
              <tr>
                <Kopfzelle className="sm:w-14">{axon ? 'Index' : 'Nr.'}</Kopfzelle>
                <Kopfzelle>Name</Kopfzelle>
                <Kopfzelle>Kategorie</Kopfzelle>
                <Kopfzelle>Status</Kopfzelle>
                <Kopfzelle className="text-right sm:w-px"><span className="sr-only">Aktionen</span></Kopfzelle>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {documents.map((doc, index) => (
                <Reihe key={doc.id}>
                  {/* AXON: fester Platz im Connector (axon_<n>), sonst laufende Nummer */}
                  <Zelle titel={axon ? 'Index' : 'Nr.'} className="font-mono text-xs text-text-hinweis">
                    {axon ? (doc.axon_index ?? '–') : index + 1}
                  </Zelle>
                  <Zelle>
                    <span className="flex flex-col gap-0.5">
                      <span className="font-semibold">{doc.name}</span>
                      <span className="text-xs text-text-hinweis">{doc.filename}</span>
                    </span>
                  </Zelle>
                  <Zelle titel="Kategorie" className="text-text-zweit">{doc.category || '–'}</Zelle>
                  <Zelle titel="Status">
                    {doc.active ? <Markierung text="Aktiv" /> : <Markierung text="Inaktiv" farbe="var(--color-text-hinweis)" />}
                  </Zelle>
                  <Zelle className="text-right">
                    <Symbolreihe>
                      {editingId === doc.id
                        ? <Symbolknopf symbol="schliessen" beschriftung="Schließen" onClick={resetForm} />
                        : <Symbolknopf symbol="bearbeiten" beschriftung="Bearbeiten" onClick={() => startEdit(doc)} />}
                      {doc.active
                        ? <Symbolknopf symbol="deaktivieren" beschriftung="Deaktivieren" onClick={() => handleToggleActive(doc)} />
                        : <Symbolknopf symbol="aktivieren" beschriftung="Aktivieren" onClick={() => handleToggleActive(doc)} />}
                      <Symbolknopf symbol="loeschen" beschriftung="Löschen" gefahr onClick={() => setDeleteTarget(doc)} />
                    </Symbolreihe>
                  </Zelle>
                </Reihe>
              ))}
            </tbody>
          </table>
        </Tabellenflaeche>
      </Zustand>

      <Rueckfrage
        offen={deleteTarget !== null}
        aufOffen={(o) => { if (!o) setDeleteTarget(null); }}
        titel={`${wort} löschen`}
        bestaetigenText="Löschen"
        art="gefahr"
        laeuft={deleting}
        aufBestaetigen={handleDeleteConfirm}
      >
        <p>„{deleteTarget?.name}“ wird unwiderruflich gelöscht und bei allen Besuchern entfernt.</p>
      </Rueckfrage>
    </>
  );
}
