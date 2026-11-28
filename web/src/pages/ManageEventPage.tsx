import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api, ApiError, type Attendee, type KursiEvent } from '../api';
import { useAuth } from '../auth';
import { BackLink, Loading, Notice } from '../components';
import { dayAndTime, longDate, timeRange } from '../format';
import { StatusPill } from './MyEventsPage';

export function ManageEventPage() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash;

  const [event, setEvent] = useState<KursiEvent | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notAllowed, setNotAllowed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const found = await api.getEvent(id);
      setEvent(found);
      setAttendees(found.status === 'draft' ? [] : (await api.listAttendees(id)).data);
    } catch (err) {
      if (
        err instanceof ApiError &&
        ['forbidden', 'not-found', 'validation-failed'].includes(err.kind)
      ) {
        setNotAllowed(true);
      } else {
        setError(err instanceof Error ? err.message : 'The event could not be loaded.');
      }
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (notAllowed) {
    return (
      <>
        <BackLink to="/my-events">My events</BackLink>
        <h1 className="display">Not one of your events</h1>
        <p className="lead">Only an event’s organizer and admins can manage it.</p>
      </>
    );
  }
  if (!event) return error ? <Notice tone="danger">{error}</Notice> : <Loading what="the event" />;

  const user = session.user;
  if (user && user.role !== 'admin' && user.id !== event.organizerId) {
    return (
      <>
        <BackLink to="/my-events">My events</BackLink>
        <h1 className="display">Not one of your events</h1>
        <p className="lead">
          Only an event’s organizer and admins can manage it.{' '}
          <Link to={`/events/${event.id}`}>See its page</Link>
        </p>
      </>
    );
  }

  async function act(action: 'publish' | 'cancel') {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      if (action === 'publish') {
        await api.publishEvent(id);
        setDone('Published. The event is listed now, and people can book seats.');
      } else {
        await api.cancelEvent(id);
        setDone('The event is cancelled, and every booking with it.');
      }
      setConfirming(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const started = new Date(event.startsAt).getTime() <= Date.now();

  return (
    <>
      <BackLink to="/my-events">My events</BackLink>

      {flash && !done && <Notice tone="success">{flash}</Notice>}
      {done && <Notice tone="success">{done}</Notice>}
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {event.status === 'draft' && (
        <div className="notice notice-draft notice-action">
          <span>
            <strong>This is a draft.</strong> Only you and admins can see it. Publishing lists it
            and opens bookings.
          </span>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => act('publish')}
          >
            {busy ? 'Publishing…' : 'Publish event'}
          </button>
        </div>
      )}
      {event.status === 'cancelled' && !done && (
        <Notice tone="danger">
          <strong>This event was cancelled.</strong> Its bookings were cancelled with it.
        </Notice>
      )}

      <div className="page-head">
        <div>
          <h1 className="display">{event.title}</h1>
          <p className="lead">
            {longDate(event.startsAt)}, {timeRange(event.startsAt, event.endsAt)} · {event.venue}
          </p>
          <p className="row">
            <StatusPill status={event.status} />
            {event.status !== 'draft' && (
              <Link to={`/events/${event.id}`}>See the public page</Link>
            )}
          </p>
        </div>
        {event.status !== 'cancelled' && (
          <div className="row">
            <Link to={`/my-events/${event.id}/edit`} className="btn btn-outline">
              Edit details
            </Link>
            {!started && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setConfirming(true)}
              >
                Cancel event
              </button>
            )}
          </div>
        )}
      </div>

      {confirming && (
        <div className="confirm confirm-row" role="alertdialog" aria-label="Cancel this event?">
          <p>
            <strong>Cancel {event.title}?</strong>{' '}
            {event.seatsBooked > 0
              ? `${event.seatsBooked === 1 ? 'The booking is' : `All ${event.seatsBooked} bookings are`} cancelled too, and this can’t be undone.`
              : 'This can’t be undone.'}
          </p>
          <button
            type="button"
            className="btn btn-outline btn-small"
            onClick={() => setConfirming(false)}
          >
            Keep the event
          </button>
          <button
            type="button"
            className="btn btn-danger btn-small"
            disabled={busy}
            onClick={() => act('cancel')}
          >
            Cancel event
          </button>
        </div>
      )}

      <div className="stats">
        <div>
          <p>Seats booked</p>
          <strong>{event.seatsBooked}</strong>
        </div>
        <div>
          <p>Seats left</p>
          <strong>{event.status === 'cancelled' ? 0 : event.seatsLeft}</strong>
        </div>
        <div>
          <p>Capacity</p>
          <strong>{event.capacity}</strong>
        </div>
      </div>

      <h2 className="section-title">Attendees</h2>
      {attendees.length === 0 ? (
        <p className="empty">
          {event.status === 'draft'
            ? 'Nobody can book yet. Attendees show up here once you publish.'
            : event.status === 'cancelled'
              ? 'No attendees: the bookings were cancelled with the event.'
              : 'Nobody has booked yet.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Booked</th>
              </tr>
            </thead>
            <tbody>
              {attendees.map((a) => (
                <tr key={a.bookingId}>
                  <td className="strong">{a.user.name}</td>
                  <td>{a.user.email}</td>
                  <td className="muted nowrap">{dayAndTime(a.bookedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
