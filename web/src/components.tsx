import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { initialOf, shortName, useAuth } from './auth';
import { dateStub } from './format';

// --- Icons: inline strokes in the current text colour ------------------------------------------

const Svg = ({ size = 18, children }: { size?: number; children: ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ClockIcon = () => (
  <Svg size={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
export const PinIcon = () => (
  <Svg size={16}>
    <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Svg>
);
export const SearchIcon = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </Svg>
);
export const BackIcon = () => (
  <Svg>
    <path d="M15 18l-6-6 6-6" />
  </Svg>
);
export const PlusIcon = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const CheckIcon = () => (
  <Svg size={16}>
    <path d="M5 12l5 5 9-10" />
  </Svg>
);
const MenuIcon = () => (
  <Svg size={20}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Svg>
);
const CloseIcon = () => (
  <Svg size={20}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

/** A chair: the app's mark, and one seat on the seat map. */
export function Chair({
  size = 48,
  kind,
}: {
  size?: number;
  kind: 'free' | 'taken' | 'mine' | 'logo';
}) {
  const colours = {
    free: { fill: 'var(--seat-free)', stroke: 'var(--kashi)' },
    taken: { fill: 'var(--seat-taken)', stroke: 'var(--seat-taken)' },
    mine: { fill: 'var(--saffron)', stroke: 'var(--ink)' },
    logo: { fill: 'none', stroke: 'var(--kashi)' },
  }[kind];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={colours.fill}
      stroke={colours.stroke}
      strokeWidth={kind === 'logo' ? 2 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 3h10v9H7z" />
      <path d="M5 12h14v3H5z" />
      <path d="M7 15v6M17 15v6" fill="none" />
    </svg>
  );
}

// --- Pieces of a ticket ------------------------------------------------------------------------

export function DateStub({ iso, size = 'md' }: { iso: string; size?: 'sm' | 'md' | 'lg' }) {
  const { mon, day, wkd } = dateStub(iso);
  return (
    <div className={`stub stub-${size}`}>
      <span>{mon}</span>
      <strong>{day}</strong>
      {size !== 'sm' && <span>{wkd}</span>}
    </div>
  );
}

/** A strip of squares that fill up as seats are booked. Decorative: the text says the numbers. */
export function SeatMeter({
  capacity,
  booked,
  cells = 20,
}: {
  capacity: number;
  booked: number;
  cells?: number;
}) {
  const filled =
    booked === 0 ? 0 : Math.max(1, Math.min(cells, Math.round((booked / capacity) * cells)));
  return (
    <div
      className="meter"
      aria-hidden="true"
      style={{ gridTemplateColumns: `repeat(${cells <= 10 ? cells : cells / 2}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span key={i} className={i < filled ? 'cell taken' : 'cell'} />
      ))}
    </div>
  );
}

/**
 * Every seat of an event: chairs for a small room, squares for a big one, and a meter when
 * there are too many to draw. The caller's own seat is the last one taken.
 */
export function SeatMap({
  capacity,
  booked,
  mine,
}: {
  capacity: number;
  booked: number;
  mine: boolean;
}) {
  const label = `${capacity - booked} of ${capacity} seats left`;
  if (capacity > 200) return <SeatMeter capacity={capacity} booked={booked} cells={40} />;

  const kindOf = (i: number) =>
    i < booked ? (mine && i === booked - 1 ? 'mine' : 'taken') : 'free';
  if (capacity <= 12) {
    return (
      <div className="chairs" role="img" aria-label={label}>
        {Array.from({ length: capacity }, (_, i) => {
          const kind = kindOf(i);
          return (
            <div key={i} className="chair">
              <Chair kind={kind} size={capacity <= 4 ? 64 : 48} />
              <span>{kind === 'mine' ? 'Yours' : kind === 'taken' ? 'Taken' : 'Free'}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="squares" role="img" aria-label={label}>
      {Array.from({ length: capacity }, (_, i) => (
        <span key={i} className={`square ${kindOf(i)}`} />
      ))}
    </div>
  );
}

export function SeatLegend() {
  return (
    <div className="legend" aria-hidden="true">
      <span>
        <span className="cell" />
        Free
      </span>
      <span>
        <span className="cell taken" />
        Taken
      </span>
    </div>
  );
}

// --- Messages ------------------------------------------------------------------------------------

export function Notice({
  tone,
  children,
  role = 'status',
}: {
  tone: 'info' | 'warn' | 'danger' | 'success' | 'draft';
  children: ReactNode;
  role?: 'status' | 'alert';
}) {
  return (
    <div className={`notice notice-${tone}`} role={role}>
      {children}
    </div>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <p className="loading" role="status">
      Loading {what}…
    </p>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="back">
      <BackIcon />
      {children}
    </Link>
  );
}

// --- Page frame -----------------------------------------------------------------------------------

function Header() {
  const { session, logOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Close the phone menu after moving to another page.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const signedIn = session.status === 'signed-in';
  const next = encodeURIComponent(location.pathname + location.search);

  return (
    <header className="site-header">
      <div className="container header-row">
        <Link to="/" className="logo">
          <Chair kind="logo" size={30} />
          <span>Kursi</span>
        </Link>
        <button
          type="button"
          className="menu-button"
          aria-expanded={open}
          aria-controls="site-nav"
          aria-label={open ? 'Close the menu' : 'Open the menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
        <div id="site-nav" className={open ? 'nav-area open' : 'nav-area'}>
          <nav aria-label="Main" className="nav">
            <NavLink to="/" end>
              Events
            </NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            <NavLink to="/my-events">My events</NavLink>
          </nav>
          {session.status === 'loading' ? null : signedIn ? (
            <div className="who">
              <span className="avatar" aria-hidden="true">
                {initialOf(session.user.name)}
              </span>
              <span>{shortName(session.user.name)}</span>
              <button
                type="button"
                className="link-button"
                onClick={async () => {
                  await logOut();
                  navigate('/');
                }}
              >
                Log out
              </button>
            </div>
          ) : (
            <Link to={`/login?next=${next}`} className="btn btn-outline">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  // Each page starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="page">
      <a href="#main" className="skip">
        Skip to the content
      </a>
      <Header />
      <main id="main" className="container main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-row">
          <span>
            Kursi is a demo app by APEX PRO. Medvia Pharma and its products are made up for the
            demo.
          </span>
          <span>
            <a href="/docs">API docs</a> ·{' '}
            <a href="https://github.com/bakirsobashy/kursi">Source on GitHub</a>
          </span>
        </div>
      </footer>
    </div>
  );
}

/** Pages that need an account send people to log in, and back here afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const location = useLocation();
  if (session.status === 'loading') return <Loading what="your account" />;
  if (session.status === 'signed-out') {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return children;
}
