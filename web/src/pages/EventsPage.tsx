import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, ApiError, type KursiEvent, type Page } from '../api';
import {
  ClockIcon,
  DateStub,
  Loading,
  Notice,
  PinIcon,
  SearchIcon,
  SeatLegend,
  SeatMeter,
} from '../components';
import { endOfDay, startOfDay, timeRange } from '../format';

const PAGE_SIZE = 10;

export function EventsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [result, setResult] = useState<Page<KursiEvent> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [datesOpen, setDatesOpen] = useState(Boolean(from || to));

  useEffect(() => {
    let active = true;
    setError(null);
    api
      .listEvents({
        q: q || undefined,
        from: from ? startOfDay(from) : undefined,
        to: to ? endOfDay(to) : undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((data) => active && setResult(data))
      .catch((err: unknown) => {
        if (!active) return;
        setResult(null);
        setError(
          err instanceof ApiError && err.kind === 'validation-failed'
            ? 'Check the dates: the end date can’t be before the start date.'
            : err instanceof Error
              ? err.message
              : 'The events could not be loaded.',
        );
      });
    return () => {
      active = false;
    };
  }, [q, from, to, page]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of ['q', 'from', 'to']) {
      const value = String(form.get(key) ?? '').trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  const filtered = Boolean(q || from || to);
  const pages = result ? Math.max(1, Math.ceil(result.meta.total / PAGE_SIZE)) : 1;
  const goTo = (n: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(n));
    setParams(next);
  };

  return (
    <>
      <div className="hero">
        <div>
          <h1 className="display">Find a seat</h1>
          <p className="lead">
            Scientific events from Medvia Pharma for doctors and pharmacists: product launches,
            hands-on workshops and CME sessions. Book a seat in one tap. A hall is never sold past
            its last seat, even when everyone books at once.
          </p>
        </div>
        <SeatLegend />
      </div>

      <form
        role="search"
        className={datesOpen ? 'search panel dates-open' : 'search panel'}
        onSubmit={search}
        key={params.toString()}
      >
        <label className="field grow">
          <span className="label-text">Search by title</span>
          <span className="input-icon">
            <SearchIcon />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Diabetes, inhaler, webinar…"
              maxLength={100}
            />
          </span>
        </label>
        <label className="field date-field">
          From
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field date-field">
          To
          <input type="date" name="to" defaultValue={to} />
        </label>
        <div className="search-actions">
          <button
            type="button"
            className="btn btn-outline dates-toggle"
            aria-expanded={datesOpen}
            onClick={() => setDatesOpen((open) => !open)}
          >
            {datesOpen ? 'Hide dates' : 'Dates'}
          </button>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {filtered && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setParams(new URLSearchParams())}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {error && <Notice tone="danger">{error}</Notice>}
      {!result && !error && <Loading what="events" />}

      {result && (
        <>
          <p className="count" aria-live="polite">
            {result.meta.total === 1 ? '1 upcoming event' : `${result.meta.total} upcoming events`}
            {filtered && ' match your search'}
          </p>
          {result.data.length === 0 ? (
            <div className="empty">
              <p>
                {filtered
                  ? 'No events match. Try another word, or clear the dates.'
                  : 'No upcoming events yet.'}
              </p>
            </div>
          ) : (
            <ol className="tickets">
              {result.data.map((event) => (
                <EventTicket key={event.id} event={event} />
              ))}
            </ol>
          )}
          {pages > 1 && (
            <nav className="pager" aria-label="Pages">
              <button
                type="button"
                className="btn btn-outline"
                disabled={page <= 1}
                onClick={() => goTo(page - 1)}
              >
                Earlier events
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button
                type="button"
                className="btn btn-outline"
                disabled={page >= pages}
                onClick={() => goTo(page + 1)}
              >
                Later events
              </button>
            </nav>
          )}
        </>
      )}
    </>
  );
}

function EventTicket({ event }: { event: KursiEvent }) {
  const soldOut = event.seatsLeft === 0;
  return (
    <li className="ticket">
      <DateStub iso={event.startsAt} />
      <div className="ticket-body">
        <h2 className="ticket-title">
          <Link to={`/events/${event.id}`}>{event.title}</Link>
        </h2>
        <p className="meta">
          <span>
            <ClockIcon />
            {timeRange(event.startsAt, event.endsAt)}
          </span>
          <span>
            <PinIcon />
            {event.venue}
          </span>
        </p>
        {event.description && <p className="desc">{event.description}</p>}
        <div className="mobile-seats">
          <SeatMeter capacity={event.capacity} booked={event.seatsBooked} cells={10} />
          {soldOut ? (
            <span className="sold-out">Sold out</span>
          ) : (
            <span>
              <strong>{event.seatsLeft}</strong> left
            </span>
          )}
        </div>
      </div>
      <div className="ticket-side">
        <SeatMeter capacity={event.capacity} booked={event.seatsBooked} />
        <div className="ticket-action">
          {soldOut ? (
            <>
              <span className="sold-out">Sold out</span>
              <Link to={`/events/${event.id}`} className="btn btn-outline btn-small">
                See details
              </Link>
            </>
          ) : (
            <>
              <span>
                <strong>{event.seatsLeft}</strong> of {event.capacity} seats left
              </span>
              <Link to={`/events/${event.id}`} className="btn btn-primary btn-small">
                Book a seat
              </Link>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
