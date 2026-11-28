import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './styles.css';

import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, RouterProvider } from 'react-router';
import { AuthProvider } from './auth';
import { Layout, RequireAuth } from './components';
import { BookingsPage } from './pages/BookingsPage';
import { EventFormPage } from './pages/EventFormPage';
import { EventPage } from './pages/EventPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { ManageEventPage } from './pages/ManageEventPage';
import { MyEventsPage } from './pages/MyEventsPage';

function NotFound() {
  return (
    <>
      <h1 className="display">Page not found</h1>
      <p className="lead">
        The link may be wrong. <Link to="/">See the upcoming events</Link>
      </p>
    </>
  );
}

const signedIn = (page: ReactNode) => <RequireAuth>{page}</RequireAuth>;

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      children: [
        { index: true, element: <EventsPage /> },
        { path: 'events/:id', element: <EventPage /> },
        { path: 'login', element: <LoginPage mode="login" /> },
        { path: 'register', element: <LoginPage mode="register" /> },
        { path: 'bookings', element: signedIn(<BookingsPage />) },
        { path: 'my-events', element: signedIn(<MyEventsPage />) },
        { path: 'my-events/new', element: signedIn(<EventFormPage key="new" />) },
        { path: 'my-events/:id', element: signedIn(<ManageEventPage />) },
        { path: 'my-events/:id/edit', element: signedIn(<EventFormPage key="edit" />) },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  // Vite's base, such as /kursi/ when the app lives under another site.
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
