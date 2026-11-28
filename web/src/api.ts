/*
 * The Kursi API, as this app uses it. Requests go to /api on the app's own origin; the dev
 * server (and, when hosted, the host) forwards them to the API.
 *
 * The access token lives in memory only. The refresh token is an HttpOnly cookie the browser
 * sends to /api/v1/auth by itself, so a reload restores the session without the app ever
 * seeing it. When a request comes back 401, the app trades the cookie for a new access token
 * once and tries again.
 */

export type EventStatus = 'draft' | 'published' | 'cancelled';

export interface KursiEvent {
  id: string;
  organizerId: string;
  title: string;
  description: string | null;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsBooked: number;
  seatsLeft: number;
  status: EventStatus;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Booking {
  id: string;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
  event: Pick<KursiEvent, 'id' | 'title' | 'venue' | 'startsAt' | 'endsAt' | 'status'>;
}

export interface Attendee {
  bookingId: string;
  bookedAt: string;
  user: { id: string; name: string; email: string };
}

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

export interface EventInput {
  title: string;
  description: string | null;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
}

/** An error the API answered with (RFC 9457 Problem Details), or a failed connection. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** The problem type's name, such as "event-sold-out"; "network" when nothing answered. */
    readonly kind: string,
    message: string,
    /** For "validation-failed": each invalid field (such as "endsAt") and why. */
    readonly fields: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

/**
 * Swaps the refresh cookie for a new access token. Concurrent callers share one request:
 * the API rotates the cookie on every refresh and ends the session if an old one comes back.
 */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        accessToken = null;
        return false;
      }
      accessToken = ((await res.json()) as { accessToken: string }).accessToken;
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const send = () =>
    fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res: Response;
  try {
    res = await send();
    // An expired access token: get a new one once, then try again.
    if (res.status === 401 && accessToken && !path.startsWith('/api/v1/auth/')) {
      if (await refreshSession()) res = await send();
    }
  } catch {
    throw new ApiError(
      0,
      'network',
      "Kursi's server can't be reached. Check your connection and try again.",
    );
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (res.ok) return data as T;

  const problem = (data ?? {}) as {
    type?: string;
    title?: string;
    detail?: string;
    errors?: { path: string; message: string }[];
  };
  const kind = problem.type?.split('#')[1] ?? `http-${res.status}`;
  throw new ApiError(
    res.status,
    kind,
    problem.detail ?? problem.title ?? 'Something went wrong. Try again.',
    problem.errors,
  );
}

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const api = {
  async login(email: string, password: string) {
    const body = await request<{ accessToken: string }>('POST', '/api/v1/auth/login', {
      email,
      password,
    });
    accessToken = body.accessToken;
  },
  register: (input: { name: string; email: string; password: string }) =>
    request<User>('POST', '/api/v1/auth/register', input),
  async logout() {
    try {
      await request<void>('POST', '/api/v1/auth/logout');
    } finally {
      accessToken = null;
    }
  },
  me: () => request<User>('GET', '/api/v1/users/me'),

  listEvents: (params: { q?: string; from?: string; to?: string; page?: number; limit?: number }) =>
    request<Page<KursiEvent>>('GET', `/api/v1/events${query(params)}`),
  getEvent: (id: string) => request<KursiEvent>('GET', `/api/v1/events/${id}`),
  createEvent: (input: EventInput) => request<KursiEvent>('POST', '/api/v1/events', input),
  updateEvent: (id: string, changes: Partial<EventInput>) =>
    request<KursiEvent>('PATCH', `/api/v1/events/${id}`, changes),
  publishEvent: (id: string) => request<KursiEvent>('POST', `/api/v1/events/${id}/publish`),
  cancelEvent: (id: string) => request<KursiEvent>('POST', `/api/v1/events/${id}/cancel`),
  listAttendees: (id: string) =>
    request<Page<Attendee>>('GET', `/api/v1/events/${id}/bookings?limit=100`),

  bookSeat: (eventId: string) => request<Booking>('POST', `/api/v1/events/${eventId}/bookings`),
  cancelBooking: (bookingId: string) =>
    request<Booking>('POST', `/api/v1/bookings/${bookingId}/cancel`),
  myBookings: () => request<Page<Booking>>('GET', '/api/v1/users/me/bookings?limit=100'),
  myEvents: () => request<Page<KursiEvent>>('GET', '/api/v1/users/me/events?limit=100'),
};
