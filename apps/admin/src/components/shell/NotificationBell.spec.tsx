import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import * as api from '../../services/api/notifications';
import NotificationBell from './NotificationBell';

vi.mock('../../services/api/notifications');

it('returns focus to the bell on Escape from inside the panel', async () => {
  vi.mocked(api.getNotifications).mockResolvedValue({ data: [], total: 0, page: 1, limit: 50, unread: 1 });
  const user = userEvent.setup();
  render(
    <AuthContext.Provider value={{ user: { id: 'me', type: 'admin' }, setAuth: vi.fn(), clearAuth: vi.fn() }}>
      <MemoryRouter><NotificationBell /></MemoryRouter>
    </AuthContext.Provider>,
  );
  const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
  await user.click(bell);
  screen.getByRole('button', { name: 'Mark all read' }).focus();
  await user.keyboard('{Escape}');

  expect(screen.queryByRole('button', { name: 'Mark all read' })).not.toBeInTheDocument();
  expect(bell).toHaveFocus();
});
