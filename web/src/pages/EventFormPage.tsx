import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, ApiError, type EventInput, type KursiEvent } from '../api';
import { BackLink, DateStub, Loading, Notice, SeatMeter } from '../components';
import { fromInputs, time, toInputs, today } from '../format';

interface Draft {
  title: string;
  description: string;
  venue: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  capacity: string;
}

type Errors = Partial<
  Record<'title' | 'description' | 'venue' | 'start' | 'end' | 'capacity', string>
>;

const EMPTY: Draft = {
  title: '',
  description: '',
  venue: '',
  startDate: '',
  startTime: '18:00',
  endDate: '',
  endTime: '20:00',
  capacity: '30',
};

function fromEvent(event: KursiEvent): Draft {
  const start = toInputs(event.startsAt);
  const end = toInputs(event.endsAt);
  return {
    title: event.title,
    description: event.description ?? '',
    venue: event.venue,
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    capacity: String(event.capacity),
  };
}

/** The same rules the API checks, so most mistakes show up before anything is sent. */
function check(draft: Draft, original: KursiEvent | null): Errors {
  const errors: Errors = {};
  const title = draft.title.trim();
  if (title.length < 3) errors.title = 'The title needs at least 3 characters.';
  else if (title.length > 120) errors.title = 'The title can be at most 120 characters.';
  if (draft.description.trim().length > 2000)
    errors.description = 'The description can be at most 2,000 characters.';
  if (!draft.venue.trim()) errors.venue = 'Say where it happens: an address, a room, or Online.';

  if (!draft.startDate || !draft.startTime) errors.start = 'Pick the start date and time.';
  if (!draft.endDate || !draft.endTime) errors.end = 'Pick the end date and time.';
  if (!errors.start && !errors.end) {
    const start = new Date(fromInputs(draft.startDate, draft.startTime));
    const end = new Date(fromInputs(draft.endDate, draft.endTime));
    const startChanged = !original || start.getTime() !== new Date(original.startsAt).getTime();
    if (startChanged && start.getTime() <= Date.now())
      errors.start = 'The start has to be in the future.';
    if (end <= start) errors.end = 'The event has to end after it starts.';
  }

  const capacity = Number(draft.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10_000) {
    errors.capacity = 'Seats must be a whole number from 1 to 10,000.';
  } else if (original && capacity < original.seatsBooked) {
    errors.capacity = `Seats can’t go below the ${original.seatsBooked} already booked.`;
  }
  return errors;
}

function toInput(draft: Draft): EventInput {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    venue: draft.venue.trim(),
    startsAt: fromInputs(draft.startDate, draft.startTime),
    endsAt: fromInputs(draft.endDate, draft.endTime),
    capacity: Number(draft.capacity),
  };
}

/** Only what changed, as PATCH wants it. Times count as changed only if the instant moved. */
function changes(original: KursiEvent, input: EventInput): Partial<EventInput> {
  const out: Partial<EventInput> = {};
  if (input.title !== original.title) out.title = input.title;
  if (input.description !== original.description) out.description = input.description;
  if (input.venue !== original.venue) out.venue = input.venue;
  if (new Date(input.startsAt).getTime() !== new Date(original.startsAt).getTime())
    out.startsAt = input.startsAt;
  if (new Date(input.endsAt).getTime() !== new Date(original.endsAt).getTime())
    out.endsAt = input.endsAt;
  if (input.capacity !== original.capacity) out.capacity = input.capacity;
  return out;
}

/** The API's field names, mapped to this form's. */
const FIELD_OF: Record<string, keyof Errors> = {
  title: 'title',
  description: 'description',
  venue: 'venue',
  startsAt: 'start',
  endsAt: 'end',
  capacity: 'capacity',
};

export function EventFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [original, setOriginal] = useState<KursiEvent | null>(null);
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, startDate: today(), endDate: today() });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api
      .getEvent(id)
      .then((event) => {
        setOriginal(event);
        setDraft(fromEvent(event));
      })
      .catch((err: unknown) =>
        setLoadError(err instanceof Error ? err.message : 'The event could not be loaded.'),
      );
  }, [id]);

  if (loadError) return <Notice tone="danger">{loadError}</Notice>;
  if (editing && !original) return <Loading what="the event" />;
  if (original?.status === 'cancelled') {
    return (
      <>
        <BackLink to={`/my-events/${original.id}`}>{original.title}</BackLink>
        <Notice tone="danger">This event was cancelled, so it can’t be changed any more.</Notice>
      </>
    );
  }

  const set = (key: keyof Draft) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setDraft((d) => {
      const next = { ...d, [key]: value };
      // Moving the start date moves the end date along, the usual case for one-day events.
      if (key === 'startDate' && d.endDate === d.startDate) next.endDate = value;
      return next;
    });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const found = check(draft, original);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Some fields need fixing.');
      return;
    }

    const input = toInput(draft);
    setBusy(true);
    try {
      if (original) {
        const patch = changes(original, input);
        if (Object.keys(patch).length > 0) await api.updateEvent(original.id, patch);
        navigate(`/my-events/${original.id}`, { state: { flash: 'Your changes are saved.' } });
      } else {
        const created = await api.createEvent(input);
        navigate(`/my-events/${created.id}`, {
          state: { flash: 'Saved as a draft. Publish it when you’re ready to open bookings.' },
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation-failed') {
        const mapped: Errors = {};
        for (const field of err.fields) {
          const key = FIELD_OF[field.path];
          if (key) mapped[key] = `This ${field.message}.`;
        }
        setErrors(mapped);
        setFormError('Some fields need fixing.');
      } else {
        setFormError(err instanceof Error ? err.message : 'Saving failed. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  const preview = toInput(draft);
  const previewStart = draft.startDate && draft.startTime ? preview.startsAt : null;
  const capacity = Math.max(0, Math.min(10_000, Math.floor(Number(draft.capacity) || 0)));
  const booked = original?.seatsBooked ?? 0;

  const describedBy = (key: keyof Errors, hint?: string) =>
    [errors[key] ? `${key}-error` : null, hint].filter(Boolean).join(' ') || undefined;
  const fieldError = (key: keyof Errors) =>
    errors[key] && (
      <span className="field-error" id={`${key}-error`}>
        {errors[key]}
      </span>
    );

  return (
    <>
      <BackLink to={original ? `/my-events/${original.id}` : '/my-events'}>
        {original ? original.title : 'My events'}
      </BackLink>
      <h1 className="display">{original ? 'Edit event' : 'New event'}</h1>
      <p className="lead">
        {original
          ? original.status === 'published'
            ? 'People who booked see the changes on the event’s page.'
            : 'It’s still a draft, so only you see the changes.'
          : 'It’s saved as a draft. Nobody else sees it until you publish it.'}
      </p>

      <div className="form-layout">
        <form className="panel stack form-panel" onSubmit={submit} noValidate>
          <label className="field">
            Title
            <input
              value={draft.title}
              onChange={set('title')}
              maxLength={120}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={describedBy('title', 'title-hint')}
            />
            <span className="hint" id="title-hint">
              3 to 120 characters.
            </span>
            {fieldError('title')}
          </label>
          <label className="field">
            <span>
              Description <span className="optional">Optional</span>
            </span>
            <textarea
              rows={4}
              value={draft.description}
              onChange={set('description')}
              maxLength={2000}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describedBy('description')}
            />
            {fieldError('description')}
          </label>
          <label className="field">
            Venue
            <input
              value={draft.venue}
              onChange={set('venue')}
              maxLength={200}
              aria-invalid={Boolean(errors.venue)}
              aria-describedby={describedBy('venue', 'venue-hint')}
            />
            <span className="hint" id="venue-hint">
              An address, a room, or Online.
            </span>
            {fieldError('venue')}
          </label>

          <fieldset className="pair" aria-describedby={describedBy('start')}>
            <legend>Starts</legend>
            <label className="field small-label">
              Date
              <input
                type="date"
                value={draft.startDate}
                onChange={set('startDate')}
                aria-invalid={Boolean(errors.start)}
              />
            </label>
            <label className="field small-label">
              Time
              <input
                type="time"
                value={draft.startTime}
                onChange={set('startTime')}
                aria-invalid={Boolean(errors.start)}
              />
            </label>
            {fieldError('start')}
          </fieldset>
          <fieldset className="pair" aria-describedby={describedBy('end')}>
            <legend>Ends</legend>
            <label className="field small-label">
              Date
              <input
                type="date"
                value={draft.endDate}
                onChange={set('endDate')}
                aria-invalid={Boolean(errors.end)}
              />
            </label>
            <label className="field small-label">
              Time
              <input
                type="time"
                value={draft.endTime}
                onChange={set('endTime')}
                aria-invalid={Boolean(errors.end)}
              />
            </label>
            {fieldError('end')}
          </fieldset>
          <p className="small muted">Times are in Baghdad time (UTC+3).</p>

          <label className="field narrow-field">
            Seats
            <input
              type="number"
              inputMode="numeric"
              min={Math.max(1, booked)}
              max={10000}
              value={draft.capacity}
              onChange={set('capacity')}
              aria-invalid={Boolean(errors.capacity)}
              aria-describedby={describedBy('capacity', 'capacity-hint')}
            />
            <span className="hint" id="capacity-hint">
              {booked > 0 ? `${booked} already booked, so at least ${booked}.` : '1 to 10,000.'}
            </span>
            {fieldError('capacity')}
          </label>

          {formError && (
            <Notice tone="danger" role="alert">
              {formError}
            </Notice>
          )}
          <div className="row form-actions">
            <button type="submit" className="btn btn-primary btn-big" disabled={busy}>
              {busy ? 'Saving…' : original ? 'Save changes' : 'Save draft'}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => navigate(original ? `/my-events/${original.id}` : '/my-events')}
            >
              Cancel
            </button>
          </div>
        </form>

        <aside className="preview" aria-label="Preview">
          <h2 className="section-title small-title">How it will look</h2>
          <div className="ticket ticket-preview">
            {previewStart ? (
              <DateStub iso={previewStart} size="sm" />
            ) : (
              <div className="stub stub-sm" />
            )}
            <div className="ticket-body">
              <p className="ticket-title">{preview.title || 'Your event’s title'}</p>
              <p className="meta">
                {previewStart ? time(previewStart) : 'Time'} · {preview.venue || 'Venue'}
              </p>
              <SeatMeter
                capacity={Math.max(1, capacity)}
                booked={Math.min(booked, Math.max(1, capacity))}
              />
              <p className="small">
                <strong>{Math.max(0, capacity - booked)}</strong> of {capacity} seats left
              </p>
            </div>
          </div>
          <p className="small muted">
            After you publish, you can still change the details. Seats can’t go below the number
            already booked.
          </p>
        </aside>
      </div>
    </>
  );
}
