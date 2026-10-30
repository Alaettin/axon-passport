import { useState, useEffect } from 'react';
import {
  Eingabe, Fehlerhinweis, Flaeche, Knopf, Kopfzelle, Markierung, Reihe, Tabellenflaeche, Ueberschrift, Zelle, Zustand,
} from '../../bausteine/basis';
import { Rueckfrage } from '../../bausteine/dialog';
import { Symbolknopf, Symbolreihe } from '../../bausteine/symbole';
import { api } from '../../services/api';
import type { Contact } from '../../types';

export default function AdminContacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: '', company: '', role: '', email: '', phone: '', website: '', linkedin: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { loadContacts(); }, []);

  async function loadContacts() {
    try {
      const result = await api.adminGetContacts();
      setContacts(result.contacts);
    } catch (err) {
      console.error(err);
      setError('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setFormData({ name: '', company: '', role: '', email: '', phone: '', website: '', linkedin: '', notes: '' });
    setShowForm(false);
    setEditingId(null);
  }

  function startEdit(contact: Contact) {
    setFormData({
      name: contact.name,
      company: contact.company || '',
      role: contact.role || '',
      email: contact.email || '',
      phone: contact.phone || '',
      website: contact.website || '',
      linkedin: contact.linkedin || '',
      notes: contact.notes || '',
    });
    setEditingId(contact.id);
    setShowForm(true);
  }

  async function handleSave() {
    if (!formData.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await api.adminUpdateContact(editingId, formData);
      } else {
        await api.adminCreateContact(formData);
      }
      resetForm();
      await loadContacts();
    } catch (err) {
      console.error(err);
      setError('Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(contact: Contact) {
    try {
      await api.adminUpdateContact(contact.id, { active: !contact.active });
      await loadContacts();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.adminDeleteContact(deleteTarget.id);
      setDeleteTarget(null);
      await loadContacts();
    } catch (err) {
      console.error(err);
      setError('Fehler beim Löschen.');
    } finally {
      setDeleting(false);
    }
  }

  type Feldname = keyof typeof formData;
  const feld = (name: Feldname) => ({
    value: formData[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFormData(d => ({ ...d, [name]: e.target.value })),
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Ueberschrift>Kontakte</Ueberschrift>
        <Knopf onClick={() => { resetForm(); setShowForm(!showForm); }}>Ansprechpartner anlegen</Knopf>
      </div>

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      {showForm && (
        <Flaeche className="flex flex-col gap-4.5 p-6 sm:p-8">
          <h2 className="text-xl font-bold">{editingId ? 'Ansprechpartner bearbeiten' : 'Neuer Ansprechpartner'}</h2>
          <div className="grid gap-4.5 sm:grid-cols-2">
            <Eingabe titel="Name *" {...feld('name')} />
            <Eingabe titel="Firma" placeholder="z. B. Neoception GmbH" {...feld('company')} />
            <Eingabe titel="Rolle" placeholder="z. B. Sales Manager" {...feld('role')} />
            <Eingabe titel="E-Mail" type="email" {...feld('email')} />
            <Eingabe titel="Telefon" type="tel" {...feld('phone')} />
            <Eingabe titel="Website" placeholder="z. B. www.neoception.com" {...feld('website')} />
            <Eingabe titel="LinkedIn" placeholder="z. B. linkedin.com/in/name" {...feld('linkedin')} />
            <Eingabe titel="Notizen" {...feld('notes')} />
          </div>
          <div className="flex flex-wrap justify-end gap-3 max-sm:[&>*]:flex-1">
            <Knopf art="rand" onClick={resetForm}>Abbrechen</Knopf>
            <Knopf onClick={handleSave} laedt={saving} disabled={!formData.name.trim()}>
              {editingId ? 'Speichern' : 'Anlegen'}
            </Knopf>
          </div>
        </Flaeche>
      )}

      <Zustand laedt={loading} fehler={null} leer={contacts.length === 0} leerText="Noch keine Ansprechpartner angelegt.">
        <Tabellenflaeche>
          <table className="w-full border-collapse text-sm max-sm:block sm:min-w-[720px]">
            <thead className="max-sm:hidden">
              <tr>
                <Kopfzelle className="sm:w-14">Nr.</Kopfzelle>
                <Kopfzelle>Name</Kopfzelle>
                <Kopfzelle>Firma und Rolle</Kopfzelle>
                <Kopfzelle>E-Mail</Kopfzelle>
                <Kopfzelle>Status</Kopfzelle>
                <Kopfzelle className="text-right sm:w-px"><span className="sr-only">Aktionen</span></Kopfzelle>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {contacts.map((contact, index) => (
                <Reihe key={contact.id}>
                  <Zelle titel="Nr." className="font-mono text-xs text-text-hinweis">{index + 1}</Zelle>
                  <Zelle className="font-semibold">{contact.name}</Zelle>
                  <Zelle titel="Firma">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{contact.company || '–'}</span>
                      {contact.role && <span className="text-xs text-text-hinweis">{contact.role}</span>}
                    </span>
                  </Zelle>
                  <Zelle titel="E-Mail" className="text-text-zweit">{contact.email || '–'}</Zelle>
                  <Zelle titel="Status">
                    {contact.active ? <Markierung text="Aktiv" /> : <Markierung text="Inaktiv" farbe="var(--color-text-hinweis)" />}
                  </Zelle>
                  <Zelle className="text-right">
                    <Symbolreihe>
                      {editingId === contact.id
                        ? <Symbolknopf symbol="schliessen" beschriftung="Schließen" onClick={resetForm} />
                        : <Symbolknopf symbol="bearbeiten" beschriftung="Bearbeiten" onClick={() => startEdit(contact)} />}
                      {contact.active
                        ? <Symbolknopf symbol="deaktivieren" beschriftung="Deaktivieren" onClick={() => handleToggleActive(contact)} />
                        : <Symbolknopf symbol="aktivieren" beschriftung="Aktivieren" onClick={() => handleToggleActive(contact)} />}
                      <Symbolknopf symbol="loeschen" beschriftung="Löschen" gefahr onClick={() => setDeleteTarget(contact)} />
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
        titel="Ansprechpartner löschen"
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
