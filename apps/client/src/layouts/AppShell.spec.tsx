import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import * as notifications from '../services/api/notifications';
import * as settings from '../services/api/settings';
import * as profile from '../services/api/profile';
import { appSettings, expiring, notificationList } from '../test/settingsFixtures';
import HomePage from '../pages/HomePage';
import AppShell from './AppShell';

vi.mock('../services/api/notifications');
vi.mock('../services/api/settings');
vi.mock('../services/api/profile');
vi.mock('../components/home/HomePets', () => ({ default: () => null }));

const open = () =>
  render(
    <AuthContext.Provider value={{ user: { id: 'u', type: 'client' }, setAuth: vi.fn(), clearAuth: vi.fn() }}>
      <MemoryRouter initialEntries={['/home']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/pets/:id" element={<p>pet page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

// jsdom applies no CSS, so both the mobile and the web header are present, as in the real DOM.
const bells = () => screen.findAllByRole('button', { name: 'Notifications, 1 unread' });

describe('AppShell notifications', () => {
  beforeEach(() => {
    vi.mocked(profile.getProfile).mockReturnValue(new Promise(() => {}));
    vi.mocked(settings.getSettings).mockResolvedValue(appSettings);
    vi.mocked(notifications.getNotifications).mockResolvedValue(notificationList(expiring));
    vi.mocked(notifications.markNotificationRead).mockResolvedValue({} as never);
    vi.mocked(notifications.markAllNotificationsRead).mockResolvedValue({} as never);
  });

  it.each([0, 1])('opens the clicked notification from header %i and marks it read', async (header) => {
    const user = userEvent.setup();
    open();
    await user.click((await bells())[header]!);
    // The home card lists it too; the panel's row comes first in the document.
    await user.click(screen.getAllByRole('button', { name: /rocky's licence expires soon/i })[0]!);
    expect(screen.getByText('pet page')).toBeInTheDocument();
    expect(notifications.markNotificationRead).toHaveBeenCalledWith('n1');
  });

  it('marks all read', async () => {
    const user = userEvent.setup();
    open();
    await user.click((await bells())[0]!);
    vi.mocked(notifications.getNotifications).mockResolvedValue(notificationList({ ...expiring, read: true }));
    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(notifications.markAllNotificationsRead).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /1 unread/ })).not.toBeInTheDocument();
  });

  it.each([0, 1])('returns focus to bell %i on Escape from inside its panel', async (header) => {
    const user = userEvent.setup();
    open();
    const bell = (await bells())[header]!;
    await user.click(bell);
    screen.getByRole('button', { name: 'Mark all read' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Mark all read' })).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('says when the list cannot be loaded and tries again', async () => {
    vi.mocked(notifications.getNotifications).mockRejectedValue(new Error('down'));
    const user = userEvent.setup();
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load notifications.');
    vi.mocked(notifications.getNotifications).mockResolvedValue(notificationList());
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No notifications')).toBeInTheDocument();
  });
});
