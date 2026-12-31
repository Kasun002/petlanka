import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoleName, type AppSettings } from '@petlanka/types';
import { AuthProvider } from '../context/AuthContext';
import * as api from '../services/api/settings';
import SettingsPage from './SettingsPage';

vi.mock('../services/api/settings');

const settings: AppSettings = {
  organisationName: 'PetLanka',
  supportEmail: '',
  supportPhone: '',
  officeHours: '',
  districts: ['Colombo'],
  fees: {
    ONE_YEAR: { sterilised: 1500, unsterilised: 2500 },
    THREE_YEAR: { sterilised: 4050, unsterilised: 6750 },
  },
};

const open = (role: RoleName) => {
  localStorage.setItem('user', JSON.stringify({ id: 'me', type: 'admin', role }));
  render(<AuthProvider><SettingsPage /></AuthProvider>);
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(api.getSettings).mockResolvedValue(settings);
  vi.mocked(api.saveSettings).mockImplementation((body) => Promise.resolve(body));
});

it('lets a Super Admin save the whole object with numeric fees', async () => {
  const user = userEvent.setup();
  open(RoleName.SUPER_ADMIN);
  const fee = await screen.findByLabelText('Fee, 1 year, sterilised');
  await user.clear(fee);
  await user.type(fee, '1800');
  await user.click(screen.getByRole('checkbox', { name: 'Kandy' }));
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Settings saved.')).toBeInTheDocument();
  expect(api.saveSettings).toHaveBeenCalledWith({
    ...settings,
    districts: ['Colombo', 'Kandy'],
    fees: { ...settings.fees, ONE_YEAR: { sterilised: 1800, unsterilised: 2500 } },
  });
});

it('does not save an invalid fee or no district', async () => {
  const user = userEvent.setup();
  open(RoleName.SUPER_ADMIN);
  await user.clear(await screen.findByLabelText('Fee, 1 year, sterilised'));
  await user.click(screen.getByRole('checkbox', { name: 'Colombo' }));
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText(/Enter a whole number/)).toBeInTheDocument();
  expect(screen.getByText('Select at least one district')).toBeInTheDocument();
  expect(api.saveSettings).not.toHaveBeenCalled();
});

it.each([
  ['Support phone', '-------', /at least 7 digits/i],
  ['Support email', 'a@b.c', /valid email/i],
])('refuses on the field what the server would refuse: %s %s', async (label, value, message) => {
  const user = userEvent.setup();
  open(RoleName.SUPER_ADMIN);
  await user.type(await screen.findByLabelText(label), value);
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(api.saveSettings).not.toHaveBeenCalled();
});

it('is read only for other roles', async () => {
  open(RoleName.ADMIN);
  expect(await screen.findByLabelText('Organisation name')).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Colombo' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
});
