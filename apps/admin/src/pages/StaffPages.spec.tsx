import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { RoleName, type AdminAccount } from '@petlanka/types';
import { AuthProvider } from '../context/AuthContext';
import { AUTH_EXPIRED_EVENT } from '../interceptors/auth.interceptor';
import App from '../app/App';
import SidebarContent from '../components/shell/SidebarContent';
import * as users from '../services/api/adminUsers';
import * as assignments from '../services/api/assignments';
import * as applications from '../services/api/applications';
import { applicationList } from '../test/applicationFixtures';

vi.mock('../services/api/adminUsers');
vi.mock('../services/api/assignments');
vi.mock('../services/api/applications');

const account: AdminAccount = {
  id: 'me', email: 'boss@petlanka.lk', firstName: 'Nadeeka', lastName: 'Fernando', role: RoleName.SUPER_ADMIN,
  district: null, isActive: true, lastActiveAt: null, createdAt: '2026-01-01T00:00:00.000Z',
};

const open = (path: string, role: RoleName, ui: React.ReactNode = <App />) => {
  localStorage.setItem('user', JSON.stringify({ id: 'me', type: 'admin', role }));
  render(<MemoryRouter initialEntries={[path]}><AuthProvider>{ui}</AuthProvider></MemoryRouter>);
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(applications.getApplications).mockResolvedValue(applicationList);
  vi.mocked(users.getAccounts).mockResolvedValue({ data: [account], total: 1, page: 1, limit: 10 });
  vi.mocked(assignments.getReviewers).mockResolvedValue([
    { id: 'r1', name: 'Dilani A', role: RoleName.MODERATOR, district: 'Galle', activeCount: 1 },
  ]);
});

it('hides Users and Assign from a reviewer', () => {
  open('/', RoleName.MODERATOR, <SidebarContent onNavigate={vi.fn()} onLogout={vi.fn()} />);
  expect(screen.queryByRole('link', { name: /users/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /assign/i })).not.toBeInTheDocument();
});

it('shows the initial password once and stores it nowhere', async () => {
  vi.mocked(users.createAccount).mockResolvedValue({ user: account, initialPassword: 'S3cret-once' });
  const user = userEvent.setup();
  open('/users', RoleName.SUPER_ADMIN);

  await user.click(await screen.findByRole('button', { name: /add user/i }));
  await user.type(screen.getByLabelText('First name'), 'New');
  await user.type(screen.getByLabelText('Last name'), 'Person');
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'new@petlanka.lk');
  await user.selectOptions(screen.getByRole('dialog').querySelector('select[name="role"]')!, 'MODERATOR');
  await user.click(screen.getByRole('button', { name: 'Save user' }));

  expect(await screen.findByText('S3cret-once')).toBeInTheDocument();
  expect(JSON.stringify({ ...localStorage })).not.toContain('S3cret-once');
  await user.keyboard('{Escape}');
  expect(screen.getByText('S3cret-once')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'I have saved it' }));
  expect(screen.queryByText('S3cret-once')).not.toBeInTheDocument();
});

it('does not offer to deactivate yourself', async () => {
  open('/users', RoleName.SUPER_ADMIN);
  expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
});

it('assigns the selected applications with the assignee last read', async () => {
  vi.mocked(assignments.assignApplications).mockResolvedValue({ assigned: 1 });
  const user = userEvent.setup();
  open('/assign', RoleName.ADMIN);

  await user.click((await screen.findAllByRole('checkbox'))[0]!);
  await screen.findByRole('button', { name: /dilani a/i });
  await user.click(screen.getByRole('button', { name: 'Assign selected' }));
  await user.selectOptions(screen.getByRole('combobox', { name: 'Reviewer' }), 'r1');
  await user.click(screen.getByRole('button', { name: 'Confirm assignment' }));

  expect(assignments.assignApplications).toHaveBeenCalledWith({
    assignments: [{ applicationId: 'app-2', assigneeId: 'r1', previousAssigneeId: null }],
  });
});

it('stays on the chosen tab after reassigning', async () => {
  vi.mocked(assignments.assignApplications).mockResolvedValue({ assigned: 1 });
  const user = userEvent.setup();
  open('/assign', RoleName.ADMIN);

  await user.click(await screen.findByRole('button', { name: /dilani a/i }));
  await user.click(screen.getByRole('button', { name: 'Info requested' }));
  await user.click((await screen.findAllByRole('checkbox'))[0]!);
  await user.click(screen.getByRole('button', { name: 'Assign selected' }));
  await user.selectOptions(screen.getByRole('combobox', { name: 'Reviewer' }), 'r1');
  await user.click(screen.getByRole('button', { name: 'Confirm assignment' }));

  const tab = await screen.findByRole('button', { name: 'Info requested' });
  expect(tab).toHaveAttribute('aria-pressed', 'true');
});

it('goes back a page when the last row on it is deactivated', async () => {
  const other = { ...account, id: 'u2' };
  vi.mocked(users.getAccounts).mockImplementation(({ page }) =>
    Promise.resolve({ data: [other], total: 11, page: page ?? 1, limit: 10 }));
  vi.mocked(users.setAccountActive).mockImplementation(() => {
    vi.mocked(users.getAccounts).mockImplementation(({ page }) =>
      Promise.resolve({ data: page === 1 ? [other] : [], total: 10, page: page ?? 1, limit: 10 }));
    return Promise.resolve(other);
  });
  const user = userEvent.setup();
  open('/users', RoleName.SUPER_ADMIN);

  await user.click(await screen.findByRole('button', { name: '2' }));
  await user.click(await screen.findByRole('button', { name: 'Deactivate' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));

  await waitFor(() => expect(users.getAccounts).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })));
  expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
});

it('does not offer the reviewer who already has every selected application', async () => {
  const assignee = { id: 'r1', name: 'Dilani A' };
  vi.mocked(applications.getApplications).mockResolvedValue({
    ...applicationList,
    data: applicationList.data.map((a) => ({ ...a, assignee })),
  });
  const user = userEvent.setup();
  open('/assign', RoleName.ADMIN);

  await screen.findByRole('button', { name: /dilani a.*active/i });
  for (const box of await screen.findAllByRole('checkbox')) await user.click(box);
  await user.click(screen.getByRole('button', { name: 'Assign selected' }));

  expect(within(screen.getByRole('dialog')).queryByRole('option', { name: /dilani/i })).not.toBeInTheDocument();
});

it('goes to login when the session ends', async () => {
  open('/users', RoleName.SUPER_ADMIN);
  await screen.findByRole('button', { name: /add user/i });
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  await waitFor(() => expect(screen.queryByRole('button', { name: /add user/i })).not.toBeInTheDocument());
  expect(await screen.findByText('PetLanka Admin')).toBeInTheDocument();
});
