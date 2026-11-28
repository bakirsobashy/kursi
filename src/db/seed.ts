import argon2 from 'argon2';
import { logger } from '../lib/logger.js';
import { closeDb, db } from './client.js';
import { DEMO_ATTENDEES, DEMO_EMAILS, DEMO_IDS, DEMO_PASSWORD } from './demo.js';
import { bookings, events, users } from './schema.js';

/*
 * Demo data for local development and the Swagger "Try it out" buttons.
 * Every row has a fixed ID and is inserted with ON CONFLICT DO NOTHING,
 * so running the seed twice changes nothing.
 */

const ids = DEMO_IDS;

/** A time `days` from now, on the hour, in UTC. Relative dates keep the demo events upcoming. */
function daysFromNow(days: number, hourUtc: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

const HOUR_MS = 3_600_000;

/** An event `days` from now, starting at `hourUtc` (Baghdad is UTC+3) and lasting `hours`. */
const when = (days: number, hourUtc: number, hours: number) => {
  const startsAt = daysFromNow(days, hourUtc);
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours * HOUR_MS) };
};

type DemoEvent = Omit<typeof events.$inferInsert, 'organizerId'> & { id: string };

/** Every demo event is Medvia's. */
const DEMO_EVENTS: DemoEvent[] = [
  {
    id: ids.launch,
    title: 'Metvia XR launch evening',
    description:
      'Meet our once-daily metformin for type 2 diabetes. Two endocrinologists speak, then dinner.',
    venue: 'Grand Hall, Karrada',
    ...when(14, 16, 3),
    capacity: 120,
    status: 'published',
  },
  {
    id: ids.inhaler,
    title: 'Inhaler technique workshop for pharmacists',
    description: 'Hands-on practice in counselling asthma and COPD patients. Devices provided.',
    venue: 'Room 1, Medvia Training Center, Karrada',
    ...when(17, 15, 2),
    capacity: 12,
    status: 'published',
  },
  {
    id: ids.masterclass,
    title: 'Insulin pen masterclass',
    description:
      'A small, hands-on group on starting and adjusting insulin with our new pen: choosing a starting dose, teaching patients to inject, and adjusting by blood sugar readings. For doctors, pharmacists and diabetes nurses. 3 CME hours.',
    venue: 'Room 2, Medvia Training Center, Karrada',
    ...when(21, 14, 3),
    capacity: 8,
    status: 'published',
  },
  {
    id: ids.hypertension,
    title: 'Hypertension update for GPs',
    description: 'New guidance on combination therapy, with case discussions. 2 CME hours.',
    venue: 'Conference Room, Al-Mansour',
    ...when(25, 14, 2),
    capacity: 60,
    status: 'published',
  },
  {
    id: ids.webinar,
    title: 'Antibiotic stewardship webinar',
    description: 'For hospital pharmacists, with questions for an infectious disease consultant.',
    venue: 'Online',
    ...when(30, 17, 2),
    capacity: 40,
    status: 'published',
  },
  {
    id: ids.dosing,
    title: "Children's dosing refresher",
    description:
      "The most common dosing mistakes with children's medicines, and how to avoid them.",
    venue: 'Online',
    ...when(39, 16, 2),
    capacity: 30,
    status: 'published',
  },
  {
    id: ids.symposium,
    title: 'Cardiology symposium: high blood pressure in 2027',
    description:
      'Our new fixed-dose combination for high blood pressure, with talks by two cardiologists. Still being planned, so only the Medvia team and the admin can see it.',
    venue: 'Grand Hall, Karrada',
    ...when(49, 15, 3),
    capacity: 80,
    status: 'draft',
  },
  {
    id: ids.painEvening,
    title: 'Pain management evening',
    description: 'Cancelled: the speaker could not travel.',
    venue: 'Grand Hall, Karrada',
    ...when(10, 16, 3),
    capacity: 90,
    status: 'cancelled',
  },
];

/**
 * Who holds a seat where: a run of attendees per event, by their place in DEMO_ATTENDEES.
 * Sara's own bookings are listed separately, with fixed IDs, because the API docs use them.
 */
const ATTENDEE_SEATS: [eventId: string, first: number, count: number][] = [
  [ids.launch, 0, 36],
  [ids.inhaler, 20, 12], // sold out
  [ids.masterclass, 0, 7], // one seat left
  [ids.hypertension, 4, 41],
  [ids.webinar, 10, 8],
  [ids.dosing, 30, 14],
];

/** Bookings for the attendees, each with a fixed ID so the seed stays repeatable. */
function attendeeBookings(): (typeof bookings.$inferInsert)[] {
  const rows: (typeof bookings.$inferInsert)[] = [];
  const add = (eventId: string, index: number, cancelled: boolean) => {
    const n = rows.length;
    rows.push({
      id: `0199a3c2-0000-7000-8000-${String(1000 + n).padStart(12, '0')}`,
      eventId,
      userId: DEMO_ATTENDEES[index]!.id,
      // Spread over the last few days, so the attendee lists look like real sign-ups.
      createdAt: new Date(Date.now() - (n + 1) * 47 * 60_000),
      ...(cancelled && { status: 'cancelled' as const, cancelledAt: new Date() }),
    });
  };
  for (const [eventId, first, count] of ATTENDEE_SEATS) {
    for (let i = 0; i < count; i++) add(eventId, first + i, false);
  }
  // Their seats at the cancelled event went with it, and stay as history.
  for (let i = 0; i < 5; i++) add(ids.painEvening, i, true);
  return rows;
}

/** Inserts the demo rows that are missing and returns how many of each it added. */
export async function seed() {
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });

  const allBookings: (typeof bookings.$inferInsert)[] = [
    { id: ids.saraAtLaunch, eventId: ids.launch, userId: ids.sara },
    { id: ids.saraAtWebinar, eventId: ids.webinar, userId: ids.sara },
    // Cancelled together with the event.
    {
      id: ids.saraAtPainEvening,
      eventId: ids.painEvening,
      userId: ids.sara,
      status: 'cancelled',
      cancelledAt: new Date(),
    },
    ...attendeeBookings(),
  ];

  // Each event's counter starts equal to its confirmed bookings, as booking keeps it.
  const seatsBooked = (eventId: string) =>
    allBookings.filter((b) => b.eventId === eventId && b.status !== 'cancelled').length;

  return db.transaction(async (tx) => {
    const newUsers = await tx
      .insert(users)
      .values([
        {
          id: ids.admin,
          email: DEMO_EMAILS.admin,
          name: 'Kursi Admin',
          role: 'admin',
          passwordHash,
        },
        { id: ids.medvia, email: DEMO_EMAILS.medvia, name: 'Medvia events team', passwordHash },
        { id: ids.sara, email: DEMO_EMAILS.sara, name: 'Dr. Sara Kareem', passwordHash },
        ...DEMO_ATTENDEES.map((person) => ({ ...person, passwordHash })),
      ])
      .onConflictDoNothing()
      .returning({ id: users.id });

    const newEvents = await tx
      .insert(events)
      .values(
        DEMO_EVENTS.map((event) => ({
          ...event,
          organizerId: ids.medvia,
          seatsBooked: seatsBooked(event.id),
        })),
      )
      .onConflictDoNothing()
      .returning({ id: events.id });

    const newBookings = await tx
      .insert(bookings)
      .values(allBookings)
      .onConflictDoNothing()
      .returning({ id: bookings.id });

    return { users: newUsers.length, events: newEvents.length, bookings: newBookings.length };
  });
}

/** Seeds, and logs what it added: "(all were already there)" when it added nothing. */
export async function seedAndReport() {
  const added = await seed();
  const total = added.users + added.events + added.bookings;
  logger.info(
    `Seed added ${added.users} users, ${added.events} events and ${added.bookings} bookings` +
      (total === 0 ? ' (all were already there)' : ''),
  );
}

// Runs only as a script (npm run db:seed), so tests can import seed() without side effects.
if (import.meta.main) {
  try {
    await seedAndReport();
  } catch (error) {
    logger.fatal({ err: error }, 'Seeding failed');
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}
