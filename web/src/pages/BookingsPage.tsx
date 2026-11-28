import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, type Booking } from '../api';
import { CheckIcon, DateStub, Loading, Notice } from '../components';
import { dayAndTime, shortDate, shortDateTime } from '../format';

export function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBookings((await api.myBookings()).data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your bookings could not be loaded.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancel(booking: Booking) {
    setBusy(true);
    setError(null);
    try {
      await api.cancelBooking(booking.id);
      setAsking(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The cancellation failed.');
    } finally {
      setBusy(false);
    }
  }

  const now = Date.now();
  const startsLater = (b: Booking) => new Date(b.event.startsAt).getTime() > now;
  const bySoonest = (a: Booking, b: Booking) => a.event.startsAt.localeCompare(b.event.startsAt);

  const upcoming = (bookings ?? [])
    .filter((b) => b.status === 'confirmed' && startsLater(b))
    .sort(bySoonest);
  const past = (bookings ?? [])
    .filter((b) => b.status === 'confirmed' && !startsLater(b))
    .sort(bySoonest)
    .reverse();
  const cancelled = (bookings ?? []).filter((b) => b.status === 'cancelled');

  return (
    <div className="narrow">
      <h1 className="display">My bookings</h1>
      <p className="lead">
        Your seats, soonest first. You can cancel a seat until its event starts.
      </p>

      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      {!bookings && !error && <Loading what="your bookings" />}

      {bookings && bookings.length === 0 && (
        <div className="empty">
          <p>You haven’t booked a seat yet.</p>
          <Link to="/" className="btn btn-primary">
            Find a seat
          </Link>
        </div>
      )}

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming-title">
          <h2 id="upcoming-title" className="section-title">
            Upcoming
          </h2>
          <ul className="tickets">
            {upcoming.map((booking) => (
              <li key={booking.id} className="ticket ticket-booking">
                <div className="ticket-row">
                  <DateStub iso={booking.event.startsAt} size="sm" />
                  <div className="ticket-body">
                    <h3 className="ticket-title">
                      <Link to={`/events/${booking.event.id}`}>{booking.event.title}</Link>
                    </h3>
                    <p className="meta">
                      {shortDateTime(booking.event.startsAt)} · {booking.event.venue}
                    </p>
                  </div>
                  <div className="ticket-end">
                    <span className="confirmed">
                      <CheckIcon />
                      Confirmed
                    </span>
                    {asking !== booking.id && (
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => setAsking(booking.id)}
                      >
                        Cancel seat
                      </button>
                    )}
                  </div>
                </div>
                {asking === booking.id && (
                  <div
                    className="confirm confirm-row"
                    role="alertdialog"
                    aria-label="Cancel this seat?"
                  >
                    <p>
                      Cancel your seat at <strong>{booking.event.title}</strong>? Someone else can
                      then book it.
                    </p>
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => setAsking(null)}
                    >
                      Keep my seat
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      disabled={busy}
                      onClick={() => cancel(booking)}
                    >
                      Cancel seat
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section aria-labelledby="past-title">
          <h2 id="past-title" className="section-title">
            Past
          </h2>
          <ul className="plain-list">
            {past.map((booking) => (
              <li key={booking.id}>
                <Link to={`/events/${booking.event.id}`}>{booking.event.title}</Link>
                <span>{shortDate(booking.event.startsAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cancelled.length > 0 && (
        <section aria-labelledby="cancelled-title">
          <h2 id="cancelled-title" className="section-title">
            Cancelled
          </h2>
          <ul className="plain-list cancelled-list">
            {cancelled.map((booking) => (
              <li key={booking.id}>
                <span className="struck">{booking.event.title}</span>
                <span>{shortDate(booking.event.startsAt)}</span>
                <span>
                  {booking.event.status === 'cancelled'
                    ? 'The organizer cancelled the event'
                    : `You cancelled on ${dayAndTime(booking.cancelledAt ?? booking.createdAt)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
