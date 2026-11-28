import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api, type EventStatus, type KursiEvent } from '../api';
import { Loading, Notice, PlusIcon } from '../components';
import { shortDateTime } from '../format';

type Filter = 'all' | EventStatus;

const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['published', 'Published'],
  ['cancelled', 'Cancelled'],
];

export function StatusPill({ status }: { status: EventStatus }) {
  const label = { draft: 'Draft', published: 'Published', cancelled: 'Cancelled' }[status];
  return <span className={`pill pill-${status}`}>{label}</span>;
}

export function MyEventsPage() {
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash;
  const [events, setEvents] = useState<KursiEvent[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setEvents((await api.myEvents()).data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your events could not be loaded.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function publish(event: KursiEvent) {
    setPublishing(event.id);
    setError(null);
    try {
      await api.publishEvent(event.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The event could not be published.');
    } finally {
      setPublishing(null);
    }
  }

  const shown = (events ?? []).filter((e) => filter === 'all' || e.status === filter);
  const count = (f: Filter) => (events ?? []).filter((e) => f === 'all' || e.status === f).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="display">My events</h1>
          <p className="lead">
            Events you organize. A new event starts as a draft that only you can see.
          </p>
        </div>
        <Link to="/my-events/new" className="btn btn-primary btn-big">
          <PlusIcon />
          New event
        </Link>
      </div>

      {flash && <Notice tone="success">{flash}</Notice>}
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      {!events && !error && <Loading what="your events" />}

      {events && events.length === 0 && (
        <div className="empty">
          <p>
            You don’t organize any events yet. Create one: it stays a draft until you publish it.
          </p>
        </div>
      )}

      {events && events.length > 0 && (
        <>
          <div className="chips" role="group" aria-label="Show">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? 'chip on' : 'chip'}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label} <span className="chip-count">{count(value)}</span>
              </button>
            ))}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Starts</th>
                  <th scope="col">Status</th>
                  <th scope="col">Seats booked</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <Link to={`/my-events/${event.id}`} className="table-title">
                        {event.title}
                      </Link>
                    </td>
                    <td className="nowrap">{shortDateTime(event.startsAt)}</td>
                    <td>
                      <StatusPill status={event.status} />
                    </td>
                    <td>
                      <div className="bar-cell">
                        <span className="bar" aria-hidden="true">
                          <span
                            style={{
                              width: `${Math.round((event.seatsBooked / event.capacity) * 100)}%`,
                            }}
                          />
                        </span>
                        {event.seatsBooked} of {event.capacity}
                      </div>
                    </td>
                    <td className="actions">
                      {event.status !== 'cancelled' && (
                        <Link to={`/my-events/${event.id}/edit`}>Edit</Link>
                      )}
                      {event.status === 'draft' ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          disabled={publishing === event.id}
                          onClick={() => publish(event)}
                        >
                          {publishing === event.id ? 'Publishing…' : 'Publish'}
                        </button>
                      ) : (
                        <Link to={`/my-events/${event.id}`}>
                          {event.status === 'cancelled' ? 'View' : 'Attendees'}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
