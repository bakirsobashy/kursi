import { DEMO_ATTENDEES, DEMO_EMAILS, DEMO_IDS, DEMO_PASSWORD } from '../db/demo.js';
import type { LoginBody, RegisterBody, TokenResponse } from '../schemas/auth.js';
import type { BookingResponse } from '../schemas/bookings.js';
import type { AttendeeListResponse, EventResponse } from '../schemas/events.js';
import type { UserResponse } from '../schemas/users.js';

/*
 * The examples in the API docs. They use the demo rows from src/db/seed.ts, so on a seeded
 * database the pre-filled "Try it out" requests work as they are. Each is typed by its schema,
 * and tests/openapi.test.ts parses every one, so an example can't drift from what it shows.
 */

/** A time `days` from now, on the hour, in UTC, so request examples stay in the future. */
function daysFromNow(days: number, hourUtc: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Shaped like a real access token, so it passes the schema, but it is signed with nothing. */
const sampleAccessToken = [
  base64url({ alg: 'HS256', typ: 'JWT' }),
  base64url({ role: 'user', sub: DEMO_IDS.sara, iss: 'kursi', aud: 'kursi-api' }),
  'not-a-real-signature',
].join('.');

export const loginExamples = {
  sara: {
    summary: 'Dr. Sara Kareem, a GP who books seats',
    value: { email: DEMO_EMAILS.sara, password: DEMO_PASSWORD },
  },
  medvia: {
    summary: 'The Medvia events team, who organize every event and see the attendee lists',
    value: { email: DEMO_EMAILS.medvia, password: DEMO_PASSWORD },
  },
  admin: {
    summary: 'The admin, who can manage every event',
    value: { email: DEMO_EMAILS.admin, password: DEMO_PASSWORD },
  },
} satisfies Record<string, { summary: string; value: LoginBody }>;

export const registerExample = {
  email: 'zahra@example.com',
  password: 'a-long-password',
  name: 'Dr. Zahra Ahmed',
} satisfies RegisterBody;

/** Request bodies carry times as text, before the schema turns them into dates. */
export const newEventExample = {
  title: 'Asthma in children: a case-based evening',
  description: 'Three real cases, a short quiz and dinner. For paediatricians and GPs.',
  venue: 'Grand Hall, Karrada',
  startsAt: daysFromNow(40, 15),
  endsAt: daysFromNow(40, 17),
  capacity: 60,
};

export const eventChangesExample = {
  venue: 'Room 3, Medvia Training Center, Karrada',
  capacity: 10,
};

export const tokenExample = {
  accessToken: sampleAccessToken,
  tokenType: 'Bearer',
  expiresIn: 900,
} satisfies TokenResponse;

export const userExample = {
  id: DEMO_IDS.sara,
  email: DEMO_EMAILS.sara,
  name: 'Dr. Sara Kareem',
  role: 'user',
  createdAt: '2026-10-01T09:00:00.000Z',
} satisfies UserResponse;

export const eventExample = {
  id: DEMO_IDS.masterclass,
  organizerId: DEMO_IDS.medvia,
  title: 'Insulin pen masterclass',
  description:
    'A small, hands-on group on starting and adjusting insulin with our new pen. For doctors, pharmacists and diabetes nurses. 3 CME hours.',
  venue: 'Room 2, Medvia Training Center, Karrada',
  startsAt: '2026-12-19T14:00:00.000Z',
  endsAt: '2026-12-19T17:00:00.000Z',
  capacity: 8,
  seatsBooked: 7,
  seatsLeft: 1,
  status: 'published',
  createdAt: '2026-10-01T09:00:00.000Z',
} satisfies EventResponse;

export const bookingExample = {
  id: DEMO_IDS.saraAtWebinar,
  status: 'confirmed',
  createdAt: '2026-10-01T09:00:00.000Z',
  cancelledAt: null,
  event: {
    id: DEMO_IDS.webinar,
    title: 'Antibiotic stewardship webinar',
    venue: 'Online',
    startsAt: '2026-12-28T17:00:00.000Z',
    endsAt: '2026-12-28T19:00:00.000Z',
    status: 'published',
  },
} satisfies BookingResponse;

export const attendeeListExample = {
  data: [
    {
      // The first attendee's seat at the masterclass, as the seed books it.
      bookingId: '0199a3c2-0000-7000-8000-000000001048',
      bookedAt: '2026-10-01T09:00:00.000Z',
      user: {
        id: DEMO_ATTENDEES[0]!.id,
        name: DEMO_ATTENDEES[0]!.name,
        email: DEMO_ATTENDEES[0]!.email,
      },
    },
  ],
  meta: { page: 1, limit: 20, total: 1 },
} satisfies AttendeeListResponse;

const page = (total: number) => ({ page: 1, limit: 20, total });

export const eventListExample = { data: [eventExample], meta: page(1) };
export const bookingListExample = { data: [bookingExample], meta: page(1) };
