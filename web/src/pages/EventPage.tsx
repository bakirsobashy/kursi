import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api, ApiError, type Booking, type KursiEvent } from '../api';
import { useAuth } from '../auth';
import { BackLink, DateStub, Loading, Notice, SeatMap } from '../components';
import { longDate, timeRange } from '../format';

type Message = { tone: 'danger' | 'info'; text: string } | null;

export function EventPage() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const location = useLocation();
  const [event, setEvent] = useState<KursiEvent | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const user = session.user;

  const load = useCallback(async () => {
    try {
      const [found, mine] = await Promise.all([
        api.getEvent(id),
        user ? api.myBookings() : Promise.resolve(null),
      ]);
      setEvent(found);
      setBooking(mine?.data.find((b) => b.event.id === id && b.status === 'confirmed') ?? null);
    } catch (err) {
      if (err instanceof ApiError && (err.kind === 'not-found' || err.kind === 'validation-failed'))
        setMissing(true);
      else setLoadError(err instanceof Error ? err.message : 'This event could not be loaded.');
    }
  }, [id, user]);

  useEffect(() => {
    if (session.status !== 'loading') void load();
  }, [load, session.status]);

  if (missing) {
    return (
      <>
        <BackLink to="/">All events</BackLink>
        <h1 className="display">Event not found</h1>
        <p className="lead">It may have been a draft, or the link is wrong.</p>
      </>
    );
  }
  if (loadError) return <Notice tone="danger">{loadError}</Notice>;
  if (!event) return <Loading what="the event" />;

  const started = new Date(event.startsAt).getTime() <= Date.now();
  const canManage = user !== null && (user.role === 'admin' || user.id === event.organizerId);

  async function book() {
    setBusy(true);
    setMessage(null);
    try {
      await api.bookSeat(id);
    } catch (err) {
      const text =
        err instanceof ApiError
          ? ({
              'event-sold-out':
                'Someone took the last seat just before you. This event is now sold out.',
              'already-booked': 'You already have a seat at this event.',
              'event-started': 'This event has started, so it can’t be booked any more.',
            }[err.kind] ?? err.message)
          : 'The booking failed. Try again.';
      setMessage({ tone: 'danger', text });
    }
    await load();
    setBusy(false);
  }

  async function cancel() {
    if (!booking) return;
    setBusy(true);
    try {
      await api.cancelBooking(booking.id);
      setMessage({
        tone: 'info',
        text: 'Your booking is cancelled. The seat is free for someone else.',
      });
    } catch (err) {
      setMessage({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'The cancellation failed.',
      });
    }
    setConfirmCancel(false);
    await load();
    setBusy(false);
  }

  const panel = () => {
    if (event.status === 'cancelled') return <p className="muted">Bookings are closed.</p>;
    if (event.status === 'draft')
      return <p className="muted">Bookings open when the event is published.</p>;
    if (booking) {
      return (
        <>
          <Notice tone="success">
            <strong>You have a seat.</strong> It’s in <Link to="/bookings">My bookings</Link>, and
            you can cancel it until the event starts.
          </Notice>
          {!started &&
            (confirmCancel ? (
              <div className="confirm" role="alertdialog" aria-label="Cancel your seat?">
                <p>Cancel your seat? Someone else can then book it.</p>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep my seat
                  </button>
                  <button type="button" className="btn btn-danger" disabled={busy} onClick={cancel}>
                    Cancel seat
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-wide"
                onClick={() => setConfirmCancel(true)}
              >
                Cancel my booking
              </button>
            ))}
        </>
      );
    }
    if (started) return <p className="muted">This event has started, so bookings are closed.</p>;
    if (event.seatsLeft === 0) {
      return (
        <Notice tone="danger">
          <strong>Sold out.</strong> All {event.capacity} seats are taken. If someone cancels, the
          seat shows up here again.
        </Notice>
      );
    }
    if (session.status !== 'signed-in') {
      return (
        <>
          <Link
            to={`/login?next=${encodeURIComponent(location.pathname)}`}
            className="btn btn-primary btn-wide btn-big"
          >
            Log in to book
          </Link>
          <p className="small muted">
            No account? You can create one in a minute, or use a demo account.
          </p>
        </>
      );
    }
    return (
      <>
        <button
          type="button"
          className="btn btn-primary btn-wide btn-big"
          disabled={busy}
          onClick={book}
        >
          {busy ? 'Booking…' : 'Book this seat'}
        </button>
        <p className="small muted">You can cancel any time before the event starts.</p>
      </>
    );
  };

  return (
    <>
      <BackLink to="/">All events</BackLink>

      {event.status === 'cancelled' && (
        <Notice tone="danger">
          <strong>This event was cancelled.</strong> Every booking for it was cancelled too, so
          nobody needs to do anything.
        </Notice>
      )}
      {event.status === 'draft' && (
        <Notice tone="draft">
          <strong>This is a draft.</strong> Only its organizer and admins can see it.{' '}
          {canManage && <Link to={`/my-events/${event.id}`}>Publish it from the event’s page</Link>}
        </Notice>
      )}

      <div className="event-layout">
        <article className="event-main">
          <div className="event-head">
            <DateStub iso={event.startsAt} size="lg" />
            <h1 className="display">{event.title}</h1>
          </div>
          <dl className="facts">
            <div>
              <dt>When</dt>
              <dd>
                {longDate(event.startsAt)}, {timeRange(event.startsAt, event.endsAt)}
              </dd>
            </div>
            <div>
              <dt>Where</dt>
              <dd>{event.venue}</dd>
            </div>
          </dl>
          {event.description && (
            <>
              <h2 className="section-title">About this event</h2>
              <p className="body-large">{event.description}</p>
            </>
          )}
          <p className="small muted">Times are in Baghdad time (UTC+3).</p>
          {canManage && (
            <p>
              <Link to={`/my-events/${event.id}`}>Manage this event</Link>
            </p>
          )}
        </article>

        <aside className="seat-panel" aria-labelledby="seats-title">
          <h2 id="seats-title" className="section-title">
            Seats
          </h2>
          {event.status !== 'cancelled' && (
            <>
              <SeatMap
                capacity={event.capacity}
                booked={event.seatsBooked}
                mine={booking !== null}
              />
              <p className="seats-left">
                <strong>{event.seatsLeft}</strong> of {event.capacity} seats left
              </p>
            </>
          )}
          {message && (
            <Notice tone={message.tone} role={message.tone === 'danger' ? 'alert' : 'status'}>
              {message.text}
            </Notice>
          )}
          {panel()}
        </aside>
      </div>
    </>
  );
}
