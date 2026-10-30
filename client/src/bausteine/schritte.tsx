import { cn } from './basis';

/**
 * Die Schritte der Erfassung: nummerierte Punkte, Linie dazwischen.
 *
 * Erledigt und aktiv sind gruen, kommende grau. Erledigte Schritte lassen sich anklicken,
 * kommende nicht. Unter `sm` steht nur der Name des aktiven Schritts, fuenf Beschriftungen
 * passen bei 390 px nicht nebeneinander.
 */
export function Schrittanzeige({
  schritte,
  aktuell,
  aufSchritt,
}: {
  schritte: string[];
  aktuell: number;
  aufSchritt?: (schritt: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex items-center">
        {schritte.map((text, i) => {
          const nr = i + 1;
          const erledigt = nr < aktuell;
          const aktiv = nr === aktuell;
          const klickbar = aufSchritt !== undefined && erledigt;
          return (
            <li key={text} className={cn('flex items-center', i < schritte.length - 1 && 'flex-1')}>
              <button
                type="button"
                disabled={!klickbar}
                onClick={() => aufSchritt?.(nr)}
                aria-current={aktiv ? 'step' : undefined}
                aria-label={`Schritt ${nr}: ${text}`}
                className="flex shrink-0 items-center gap-2 disabled:cursor-default"
              >
                <span
                  className={cn(
                    'flex size-8 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
                    erledigt && 'bg-primaer-dunkel text-white',
                    aktiv && 'bg-primaer text-white shadow-[0_0_0_4px_rgb(0_165_135/0.18)]',
                    !erledigt && !aktiv && 'border border-linie-feld bg-flaeche text-text-hinweis',
                  )}
                >
                  {erledigt ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  ) : (
                    nr
                  )}
                </span>
                <span
                  className={cn(
                    'hidden text-[13px] whitespace-nowrap sm:inline',
                    aktiv ? 'font-semibold text-text' : 'font-medium text-text-hinweis',
                  )}
                >
                  {text}
                </span>
              </button>
              {i < schritte.length - 1 && (
                <span aria-hidden="true" className={cn('mx-2 h-0.5 flex-1 sm:mx-3', erledigt ? 'bg-primaer-dunkel' : 'bg-linie-feld')} />
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-xs font-semibold tracking-[0.08em] text-text-hinweis uppercase sm:hidden">
        Schritt {aktuell} von {schritte.length}: <span className="text-text">{schritte[aktuell - 1]}</span>
      </p>
    </div>
  );
}
