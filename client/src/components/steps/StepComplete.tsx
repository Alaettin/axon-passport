import { useState, useEffect } from 'react';
import { Flaeche, Knopf, Monowert, Ueberschrift, Zustand } from '../../bausteine/basis';
import { api } from '../../services/api';
import type { VisitorFull } from '../../types';

interface StepCompleteProps {
  identifier: string;
  onReset: () => void;
}

export default function StepComplete({ identifier, onReset }: StepCompleteProps) {
  const [visitor, setVisitor] = useState<VisitorFull | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getVisitor(identifier)
      .then(setVisitor)
      .catch(err => console.error('Load visitor error:', err))
      .finally(() => setLoading(false));
  }, [identifier]);

  if (!loading && !visitor) {
    return (
      <Flaeche className="flex flex-col gap-5 p-6 sm:p-8">
        <p className="text-[15px] text-text-zweit">Besucher nicht gefunden.</p>
        <Knopf className="self-start max-sm:self-stretch" onClick={onReset}>
          Neuen Besucher erfassen
        </Knopf>
      </Flaeche>
    );
  }

  return (
    <Zustand laedt={loading} fehler={null}>
      {visitor && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.14em] text-primaer-dunkel uppercase">Abgeschlossen</span>
            <Ueberschrift>Erfassung gespeichert</Ueberschrift>
          </div>

          <Flaeche className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
            {visitor.avatar_path && (
              <img
                src={`/api/storage/avatars/${identifier}.png`}
                alt="Avatar"
                className="size-24 shrink-0 object-cover"
              />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-[-0.01em]">{visitor.name || identifier}</h2>
              {(visitor.position || visitor.company) && (
                <p className="text-[15px] text-text-zweit">{[visitor.position, visitor.company].filter(Boolean).join(', ')}</p>
              )}
              {visitor.email && <p className="text-sm text-text-zweit">{visitor.email}</p>}
              {visitor.phone && <p className="text-sm text-text-zweit">{visitor.phone}</p>}
              <span className="mt-1 text-text-hinweis"><Monowert wert={identifier} /></span>
            </div>
          </Flaeche>

          {(visitor.documents.length > 0 || visitor.contacts.length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Liste titel="Dokumente" eintraege={visitor.documents.map(d => d.name)} />
              <Liste
                titel="Ansprechpartner"
                eintraege={visitor.contacts.map(c => (c.role ? `${c.name}, ${c.role}` : c.name))}
              />
            </div>
          )}

          <Knopf className="self-end max-sm:self-stretch" onClick={onReset}>
            Neuen Besucher erfassen
          </Knopf>
        </div>
      )}
    </Zustand>
  );
}

function Liste({ titel, eintraege }: { titel: string; eintraege: string[] }) {
  return (
    <Flaeche>
      <h3 className="px-5 py-3.5 text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase">
        {titel} ({eintraege.length})
      </h3>
      {eintraege.length === 0 ? (
        <p className="border-t border-linie px-5 py-3 text-sm text-text-hinweis">Keine</p>
      ) : (
        <ul>
          {eintraege.map((e, i) => (
            <li key={i} className="border-t border-linie px-5 py-3 text-[15px]">{e}</li>
          ))}
        </ul>
      )}
    </Flaeche>
  );
}
