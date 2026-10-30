import { Link } from 'react-router-dom';
import { cn } from './basis';
import axon from '../assets/axon-logo.svg';

/** Breite je Stelle, die Hoehe ergibt sich aus dem Seitenverhaeltnis. */
const MASSE = {
  kopf: 'w-[72px]',
  anmeldung: 'w-[84px]',
} as const;

export const APP_NAME = 'Neoception Passport';

export function AxonLogo({ art, className }: { art: keyof typeof MASSE; className?: string }) {
  return <img src={axon} alt="Neoception AXON" className={cn('block h-auto', MASSE[art], className)} />;
}

/** AXON-Logo, Trennstrich, App-Name gruen und gesperrt. */
export function Marke({ art, zurStartseite = false }: { art: keyof typeof MASSE; zurStartseite?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3 sm:gap-4">
      {zurStartseite ? (
        <Link to="/" aria-label="Startseite" className="flex shrink-0">
          <AxonLogo art={art} />
        </Link>
      ) : (
        <AxonLogo art={art} />
      )}
      <span aria-hidden="true" className="h-7 w-px shrink-0 bg-linie" />
      <span className="min-w-0 truncate text-xs font-semibold tracking-[0.14em] text-primaer-dunkel uppercase">
        {APP_NAME}
      </span>
    </span>
  );
}
