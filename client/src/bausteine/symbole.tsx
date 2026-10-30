import type { ReactNode } from 'react';
import { cn } from './basis';

/**
 * Aktionen in Tabellenzeilen als Symbole, nebeneinander in einer Reihe.
 *
 * Textknoepfe brachen in schmalen Spalten in zwei Zeilen um. Die Beschriftung steht im
 * `aria-label` (Bildschirmleser, Tests) und im `title` (Tooltip mit der Maus).
 */

const PFADE = {
  bearbeiten: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
  schliessen: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  aktivieren: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  deaktivieren: (
    <>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 8 10 8a9.74 9.74 0 0 0 5.39-1.61" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <path d="m2 2 20 20" />
    </>
  ),
  loeschen: (
    <>
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6" /><path d="M14 11v6" />
    </>
  ),
  passwort: (
    <>
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </>
  ),
  oeffnen: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  umbenennen: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
} satisfies Record<string, ReactNode>;

export type Symbol = keyof typeof PFADE;

export function Symbolknopf({
  symbol,
  beschriftung,
  onClick,
  disabled,
  grund,
  gefahr = false,
}: {
  symbol: Symbol;
  beschriftung: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Tooltip, wenn der Knopf gesperrt ist. */
  grund?: string;
  gefahr?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={beschriftung}
      title={disabled && grund ? grund : beschriftung}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full text-text-hinweis transition-colors',
        'hover:bg-black/5 hover:text-text disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent',
        gefahr && 'hover:text-fehler',
      )}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {PFADE[symbol]}
      </svg>
    </button>
  );
}

/** Die Reihe der Symbole: nie umbrechen, rechtsbuendig. */
export function Symbolreihe({ children }: { children: ReactNode }) {
  return <span className="flex flex-nowrap items-center justify-end gap-1">{children}</span>;
}
