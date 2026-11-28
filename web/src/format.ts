/*
 * Dates and times, always in Baghdad time. The API sends and takes UTC; Iraq is UTC+3 all
 * year (no daylight saving), so a time typed into a form is sent with a +03:00 offset.
 */

const TIME_ZONE = 'Asia/Baghdad';
const OFFSET = '+03:00';

const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, ...options }).format(new Date(iso));

/** For the date block on a ticket: { mon: 'Dec', day: '19', wkd: 'Sat' }. */
export const dateStub = (iso: string) => ({
  mon: part(iso, { month: 'short' }),
  day: part(iso, { day: 'numeric' }),
  wkd: part(iso, { weekday: 'short' }),
});

/** "5:00 pm" */
export const time = (iso: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  })
    .format(new Date(iso))
    .replace(/\s?(AM|PM)$/, (_, period: string) => ` ${period.toLowerCase()}`);

/** "5:00 to 8:00 pm", or "11:00 am to 2:00 pm" when the period changes. */
export function timeRange(startIso: string, endIso: string) {
  const start = time(startIso);
  const end = time(endIso);
  const samePeriod = start.slice(-2) === end.slice(-2);
  return `${samePeriod ? start.slice(0, -3) : start} to ${end}`;
}

/** "Saturday 19 December" */
export const longDate = (iso: string) =>
  part(iso, { weekday: 'long', day: 'numeric', month: 'long' });

/** "Sat 19 Dec" */
export const shortDate = (iso: string) =>
  part(iso, { weekday: 'short', day: 'numeric', month: 'short' });

/** "Sat 19 Dec, 5:00 pm" */
export const shortDateTime = (iso: string) => `${shortDate(iso)}, ${time(iso)}`;

/** "19 Nov, 2:14 pm" */
export const dayAndTime = (iso: string) =>
  `${part(iso, { day: 'numeric', month: 'short' })}, ${time(iso)}`;

/** The Baghdad date and time of an instant, as a form's date and time inputs want them. */
export function toInputs(iso: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

/** A form's date and time inputs, as the ISO time the API takes. */
export const fromInputs = (date: string, clock: string) => `${date}T${clock}:00${OFFSET}`;

/** The start or the end of a Baghdad day, for the date filters. */
export const startOfDay = (date: string) => `${date}T00:00:00${OFFSET}`;
export const endOfDay = (date: string) => `${date}T23:59:59${OFFSET}`;

/** Today in Baghdad, as YYYY-MM-DD. */
export const today = () => toInputs(new Date().toISOString()).date;
