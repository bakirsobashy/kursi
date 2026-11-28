import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '../src/db/schema.js';
import { api, bearer, createEvent, createUser, loginAs, resetDb } from './helpers.js';

const HOUR_MS = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR_MS);

let organizer: User;
const as = async (who: User) => bearer(await loginAs(who));
const titles = (res: { body: { data: { title: string }[] } }) =>
  res.body.data.map((event) => event.title);

beforeEach(async () => {
  await resetDb();
  organizer = await createUser();
});

describe('GET /api/v1/users/me/events', () => {
  it('lists every event the user organizes, drafts and past ones too, by start time', async () => {
    await createEvent({
      organizerId: organizer.id,
      title: 'Draft',
      status: 'draft',
      startsAt: inHours(72),
    });
    await createEvent({ organizerId: organizer.id, title: 'Published', startsAt: inHours(24) });
    await createEvent({
      organizerId: organizer.id,
      title: 'Cancelled',
      status: 'cancelled',
      startsAt: inHours(48),
    });
    await createEvent({ organizerId: organizer.id, title: 'Past', startsAt: inHours(-48) });
    await createEvent({ title: "Someone else's" });

    const res = await api()
      .get('/api/v1/users/me/events')
      .set('Authorization', await as(organizer));

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Past', 'Published', 'Cancelled', 'Draft']);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 4 });
  });

  it('filters by status', async () => {
    await createEvent({ organizerId: organizer.id, title: 'Draft', status: 'draft' });
    await createEvent({ organizerId: organizer.id, title: 'Published' });

    const res = await api()
      .get('/api/v1/users/me/events?status=draft')
      .set('Authorization', await as(organizer));

    expect(titles(res)).toEqual(['Draft']);
    expect(res.body.meta.total).toBe(1);
  });

  it('pages through the list', async () => {
    for (let i = 1; i <= 3; i++) {
      await createEvent({ organizerId: organizer.id, title: `Event ${i}`, startsAt: inHours(i) });
    }

    const res = await api()
      .get('/api/v1/users/me/events?limit=2&page=2')
      .set('Authorization', await as(organizer));

    expect(titles(res)).toEqual(['Event 3']);
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3 });
  });

  it("shows an admin only the admin's own events, not everyone's", async () => {
    const admin = await createUser({ role: 'admin' });
    await createEvent({ organizerId: organizer.id });

    const res = await api()
      .get('/api/v1/users/me/events')
      .set('Authorization', await as(admin));

    expect(res.body.data).toEqual([]);
  });

  it('refuses an unknown status', async () => {
    const res = await api()
      .get('/api/v1/users/me/events?status=archived')
      .set('Authorization', await as(organizer));

    expect(res.status).toBe(400);
    expect(res.body.type).toMatch(/validation-failed$/);
  });

  it('needs a logged-in user', async () => {
    expect((await api().get('/api/v1/users/me/events')).status).toBe(401);
  });
});
