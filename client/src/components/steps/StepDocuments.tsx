import { useState, useEffect } from 'react';
import { Fehlerhinweis, Knopf, Zustand } from '../../bausteine/basis';
import { Auswahlliste } from '../../bausteine/auswahl';
import { api } from '../../services/api';
import type { Document } from '../../types';

interface StepDocumentsProps {
  identifier: string;
  onComplete: (documentIds: number[]) => void;
}

export default function StepDocuments({ identifier: _identifier, onComplete }: StepDocumentsProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getDocuments()
      .then(result => setDocuments(result.documents))
      .catch(err => {
        console.error('Load error:', err);
        setError('Fehler beim Laden der Dokumente.');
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
          titel="Dokumente zuweisen"
          punkte={documents.map((d) => ({ id: d.id, titel: d.name, unter: d.category ?? undefined }))}
          gewaehlt={selectedIds}
          aufWechsel={toggle}
          leerText="Keine Dokumente angelegt."
        />

        <Knopf className="self-end max-sm:self-stretch" onClick={() => onComplete([...selectedIds])}>
          Bestätigen und weiter
        </Knopf>
      </div>
    </Zustand>
  );
}
