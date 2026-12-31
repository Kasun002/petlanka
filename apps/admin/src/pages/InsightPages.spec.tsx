import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, useNavigate } from 'react-router-dom';
import { RoleName } from '@petlanka/types';
import { AuthProvider } from '../context/AuthContext';
import App from '../app/App';
import SidebarContent from '../components/shell/SidebarContent';
import * as applications from '../services/api/applications';
import * as api from '../services/api/insights';
import { passOwnerSearch } from '../services/ownerSearch';
import { applicationList } from '../test/applicationFixtures';
import DashboardPage from './DashboardPage';
import OwnersPage from './OwnersPage';
import ReportsPage from './ReportsPage';

vi.mock('../services/api/applications');
vi.mock('../services/api/insights');
// the shell's bell: never answers, so nothing runs after teardown
vi.mock('../services/api/notifications', () => ({ getNotifications: () => new Promise(() => {}) }));

const dashboard = {
  registeredPets: 12, activeLicences: 9, pendingApplications: 2,
  revenueThisMonth: { amount: 7500, testData: true }, recentApplications: applicationList.data,
};
const owner = {
  id: 'c1', fullName: null, nic: null, phone: null, email: 'long@example.com',
  district: null, petCount: 3, isActive: false, registeredAt: '2026-09-18T05:12:00.000Z',
};

const open = (role: RoleName, ui: React.ReactNode, path = '/') => {
  localStorage.setItem('user', JSON.stringify({ id: 'me', type: 'admin', role }));
  render(<MemoryRouter initialEntries={[path]}><AuthProvider>{ui}</AuthProvider></MemoryRouter>);
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(applications.getApplications).mockResolvedValue(applicationList);
  vi.mocked(api.getDashboard).mockResolvedValue(dashboard);
});

it('shows figures and labels mocked revenue as test data', async () => {
  open(RoleName.ADMIN, <DashboardPage />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(await screen.findByText('Rs. 7,500')).toBeInTheDocument();
  expect(screen.getByText('Test data: no money was taken')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'Review' })[0]).toHaveAttribute('href', '/applications/app-2');
});

it('shows a reviewer no revenue and an empty list', async () => {
  vi.mocked(api.getDashboard).mockResolvedValue({ ...dashboard, revenueThisMonth: null, recentApplications: [] });
  open(RoleName.MODERATOR, <DashboardPage />);
  expect(await screen.findByText('No applications yet.')).toBeInTheDocument();
  expect(screen.queryByText('Revenue this month')).not.toBeInTheDocument();
});

it('sends only the owner filters that are set', async () => {
  vi.mocked(api.getOwners).mockResolvedValue({ data: [owner], total: 1, page: 1, limit: 10 });
  open(RoleName.ADMIN, <OwnersPage />);
  expect(await screen.findByText('long@example.com')).toBeInTheDocument();
  expect(api.getOwners).toHaveBeenLastCalledWith({ page: 1, limit: 10 });
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'INACTIVE' } });
  expect(api.getOwners).toHaveBeenLastCalledWith({ page: 1, limit: 10, status: 'INACTIVE' });
});

function HeaderPick() {
  const navigate = useNavigate();
  return <button onClick={() => { passOwnerSearch('kamal'); navigate('/owners'); }}>pick</button>;
}

it('takes the header search from memory once, so no later visit brings it back', async () => {
  vi.mocked(api.getOwners).mockResolvedValue({ data: [owner], total: 1, page: 1, limit: 10 });
  passOwnerSearch('nimal');
  open(RoleName.ADMIN, <><HeaderPick /><Link to="/owners">plain</Link><OwnersPage /></>, '/owners');
  await screen.findByText('long@example.com');
  expect(api.getOwners).toHaveBeenLastCalledWith({ page: 1, limit: 10, search: 'nimal' });
  fireEvent.click(screen.getByRole('button', { name: 'pick' }));
  expect(screen.getByRole('textbox')).toHaveValue('kamal');
  expect(api.getOwners).toHaveBeenLastCalledWith({ page: 1, limit: 10, search: 'kamal' });
  fireEvent.click(screen.getByRole('link', { name: 'plain' }));
  expect(screen.getByRole('textbox')).toHaveValue('');
});

it('shows a dash and empty charts when there is nothing to report', async () => {
  vi.mocked(api.getReport).mockResolvedValue({
    summary: { totalApplications: 0, approved: 0, averageProcessingDays: null, revenueYearToDate: { amount: 0, testData: false } },
    monthly: [{ month: '2026-12', applications: 0, approved: 0 }],
    byDistrict: [],
  });
  open(RoleName.ADMIN, <ReportsPage />);
  expect(await screen.findByText('—')).toBeInTheDocument();
  expect(screen.getByText('No applications in the last six months.')).toBeInTheDocument();
  expect(screen.getByText('No applications yet.')).toBeInTheDocument();
});

it('shows an error', async () => {
  vi.mocked(api.getReport).mockRejectedValue(new Error('down'));
  open(RoleName.ADMIN, <ReportsPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load reports');
});

it('hides owners and reports from a reviewer and shows the pending badge', async () => {
  open(RoleName.MODERATOR, <SidebarContent onNavigate={vi.fn()} onLogout={vi.fn()} />);
  expect(await screen.findByRole('link', { name: 'Applications 2' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /owners|reports/i })).not.toBeInTheDocument();
});

it.each(['/owners', '/reports'])('sends a reviewer from %s to the dashboard', async (path) => {
  open(RoleName.MODERATOR, <App />, path);
  expect(await screen.findByText('Recent applications')).toBeInTheDocument();
  expect(api.getOwners).not.toHaveBeenCalled();
  expect(api.getReport).not.toHaveBeenCalled();
});
