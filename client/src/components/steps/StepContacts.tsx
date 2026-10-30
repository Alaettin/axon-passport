import { useState, useEffect } from 'react';
import { Fehlerhinweis, Knopf, Zustand } from '../../bausteine/basis';
import { Auswahlliste } from '../../bausteine/auswahl';
import { api } from '../../services/api';
import type { Contact } from '../../types';

interface StepContactsProps {
  identifier: string;
  onComplete: (contactIds: number[]) => void;
}

export default function StepContacts({ identifier: _identifier, onComplete }: StepContactsProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getContacts()
      .then(result => setContacts(result.contacts))
      .catch(err => {
        console.error('Load error:', err);
        setError('Fehler beim Laden der Ansprechpartner.');
      })
      .finally(() => setLoading(false));
  }, []);

  function toggle(id: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <Zustand laedt={loading} fehler={null}>
      <div className="flex flex-col gap-4">
        {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

        <Auswahlliste
          titel="Ansprechpartner zuweisen"
          punkte={contacts.map((c) => ({ id: c.id, titel: c.name, unter: [c.company, c.role].filter(Boolean).join(' · ') || undefined }))}
          gewaehlt={selectedIds}
          aufWechsel={toggle}
          leerText="Keine Ansprechpartner angelegt."
        />

        <Knopf className="self-end max-sm:self-stretch" onClick={() => onComplete([...selectedIds])}>
          Bestätigen und weiter
        </Knopf>
      </div>
    </Zustand>
  );
}
