import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DropdownMenu } from 'radix-ui';
import { Knopf, cn } from '../bausteine/basis';
import { Marke } from '../bausteine/logos';

/**
 * Kopfzeile und Inhaltsspalte, nach dem Rahmen der NAMUR-App.
 *
 * Ab `lg` eine Reiterzeile, darunter dieselben Eintraege in einem Menue hinter drei
 * Strichen. Beide Formen kommen aus derselben Liste, damit keine einen Punkt verliert.
 */

interface Reiter {
  pfad: string;
  text: string;
  genau?: boolean;
}

const REITER: Reiter[] = [
  { pfad: '/', text: 'Erfassung', genau: true },
  { pfad: '/besucher', text: 'Besucher' },
  { pfad: '/dokumente', text: 'Dokumente' },
  { pfad: '/axon-dokumente', text: 'AXON-Dokumente' },
  { pfad: '/kontakte', text: 'Kontakte' },
  { pfad: '/nutzer', text: 'Nutzer' },
  { pfad: '/einstellungen', text: 'Einstellungen' },
  // Nicht `/api`: dort haengt serverseitig `requireAuth`, ein Neuladen lieferte JSON.
  { pfad: '/api-docs', text: 'API' },
];

/** Aus dem Pfad bestimmt, nicht nachgehalten. Dieselbe Regel wie `NavLink end`. */
function istAktiv(pathname: string, r: Reiter): boolean {
  return r.genau === true ? pathname === r.pfad : pathname === r.pfad || pathname.startsWith(`${r.pfad}/`);
}

export default function Rahmen() {
  const navigate = useNavigate();
  const name = localStorage.getItem('auth_user') ?? '';

  function abmelden() {
    const token = localStorage.getItem('auth_token');
    if (token) {
      fetch('/api/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_user_id');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-grund text-text">
      <header className="bg-flaeche">
        <div className="flex min-h-14 items-center gap-3 border-b border-linie px-4 sm:gap-4 sm:px-6">
          <Marke art="kopf" zurStartseite />

          {/* Ab `sm`: Name und Abmelden stehen offen in der Kopfzeile. */}
          <span className="ml-auto hidden min-w-0 items-center gap-3 sm:flex">
            <span className="min-w-0 truncate text-sm font-medium">{name}</span>
            <Knopf art="rand" className="h-[34px] px-3.5 text-[13px]" onClick={abmelden}>
              Abmelden
            </Knopf>
          </span>

          {/* Unter `lg`: Navigation im Menue. */}
          <span className="ml-auto flex sm:ml-0 lg:hidden">
            <Hauptmenue name={name} aufAbmelden={abmelden} />
          </span>
        </div>

        <nav aria-label="Hauptnavigation" className="hidden border-b border-linie lg:block">
          <div className="mx-auto flex max-w-[992px] gap-1 px-4">
            {REITER.map((r) => (
              <NavLink
                key={r.pfad}
                to={r.pfad}
                end={r.genau === true}
                className={({ isActive }) =>
                  cn(
                    'flex h-[46px] shrink-0 items-center px-4 text-sm',
                    isActive
                      ? 'font-semibold text-text shadow-[inset_0_-2px_0_var(--color-primaer)]'
                      : 'font-medium text-text-hinweis hover:text-text',
                  )
                }
              >
                {r.text}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto flex max-w-[992px] flex-col gap-6 px-4 pt-8 pb-16 sm:pt-10">
        <Outlet />
      </main>
    </div>
  );
}

/** Die drei Striche. Radix bringt Tastaturbedienung, Escape und Fokusfuehrung mit. */
function Hauptmenue({ name, aufAbmelden }: { name: string; aufAbmelden: () => void }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Menü"
          className="flex size-10 items-center justify-center border border-linie text-text"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16" />
            <path d="M4 12h16" />
            <path d="M4 17h16" />
          </svg>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 flex w-[min(16rem,calc(100vw-2rem))] flex-col bg-flaeche py-1 shadow-[0_18px_48px_rgba(27,29,38,0.22)]"
        >
          {REITER.map((r) => (
            <DropdownMenu.Item
              key={r.pfad}
              onSelect={() => {
                navigate(r.pfad);
              }}
              className={cn(
                'flex h-11 cursor-pointer items-center px-4 text-sm outline-none select-none',
                'data-[highlighted]:bg-grund',
                istAktiv(pathname, r)
                  ? 'font-semibold text-text shadow-[inset_3px_0_0_var(--color-primaer)]'
                  : 'font-medium text-text-hinweis',
              )}
            >
              {r.text}
            </DropdownMenu.Item>
          ))}

          <DropdownMenu.Separator className="my-1 h-px bg-linie" />

          <DropdownMenu.Label className="truncate px-4 pt-1 pb-2 text-xs text-text-hinweis">
            Angemeldet als {name}
          </DropdownMenu.Label>
          <DropdownMenu.Item
            onSelect={aufAbmelden}
            className="flex h-11 cursor-pointer items-center px-4 text-sm font-medium text-text outline-none select-none data-[highlighted]:bg-grund"
          >
            Abmelden
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
