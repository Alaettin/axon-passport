import { cn } from './basis';

export interface Auswahlpunkt {
  id: number;
  titel: string;
  unter?: string;
}

/**
 * Eine Liste zum Ankreuzen, wie die Inhalte im Scan-Treffer der NAMUR-App: eine Flaeche,
 * Zeilen mit Trennlinie, eckiges Haekchenfeld links. Die ganze Zeile ist der Knopf, damit
 * am Telefon nicht das kleine Feld getroffen werden muss.
 */
export function Auswahlliste({
  titel,
  punkte,
  gewaehlt,
  aufWechsel,
  leerText,
}: {
  titel: string;
  punkte: Auswahlpunkt[];
  gewaehlt: Set<number>;
  aufWechsel: (id: number) => void;
  leerText: string;
}) {
  return (
    <div className="bg-flaeche shadow-flaeche">
      <div className="flex items-baseline justify-between gap-4 px-6 py-4 sm:px-8">
        <h2 className="text-lg font-bold">{titel}</h2>
        <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase tabular-nums">
          {gewaehlt.size} von {punkte.length} gewählt
        </span>
      </div>
      {punkte.length === 0 ? (
        <p className="border-t border-linie px-6 py-8 text-center sm:px-8 text-sm text-text-hinweis">{leerText}</p>
      ) : (
        <ul>
          {punkte.map((p) => {
            const an = gewaehlt.has(p.id);
            return (
              <li key={p.id} className="border-t border-linie">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={an}
                  onClick={() => aufWechsel(p.id)}
                  className={cn(
                    'flex min-h-14 w-full items-center gap-4 px-6 py-3 text-left sm:px-8 transition-colors',
                    an ? 'bg-primaer/[0.06]' : 'hover:bg-grund',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center border',
                      an ? 'border-primaer bg-primaer text-white' : 'border-linie-feld bg-flaeche',
                    )}
                  >
                    {an && (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[15px] font-semibold">{p.titel}</span>
                    {p.unter && <span className="truncate text-[13px] text-text-hinweis">{p.unter}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
