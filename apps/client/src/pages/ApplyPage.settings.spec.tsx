import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import * as api from '../services/api/applications';
import * as settingsApi from '../services/api/settings';
import { useClientProfile } from '../hooks/useClientProfile';
import { appSettings } from '../test/settingsFixtures';
import { fillDetails, pdf, renderFromHome } from './applyTestUtils';

vi.mock('../services/api/settings');
vi.mock('../hooks/useClientProfile', () => ({ useClientProfile: vi.fn(() => ({ profile: null })) }));

const refused = (status: number, message: string) =>
  new AxiosError('', '', undefined, {}, {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { message },
  });

beforeEach(() => vi.mocked(settingsApi.getSettings).mockResolvedValue(appSettings));

it('shows the new fee after a 409 and sends it on the next try', async () => {
  const submit = vi.spyOn(api, 'submitApplication')
    .mockRejectedValue(refused(409, 'The licence fee has changed, check it and submit again'));
  const user = userEvent.setup();
  renderFromHome();
  await fillDetails(user);
  await user.upload(screen.getByLabelText('Vaccination record'), pdf);
  vi.mocked(settingsApi.getSettings).mockResolvedValue({
    ...appSettings,
    fees: { ...appSettings.fees, THREE_YEAR: { sterilised: 5000, unsterilised: 7500 } },
  });
  await user.click(screen.getByRole('button', { name: /pay & submit/i }));

  expect(await screen.findByRole('radio', { name: /7,500/ })).toBeChecked();
  expect(screen.getByRole('alert')).toHaveTextContent('The licence fee has changed');
  // 7,500 for three years saves nothing against 3 x 2,500.
  expect(screen.queryByText(/^Save/)).not.toBeInTheDocument();
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0]?.[0].expectedFee).toBe(6750);
  await user.click(screen.getByRole('button', { name: /pay & submit/i }));
  expect(submit.mock.calls[1]?.[0].expectedFee).toBe(7500);
});

it('does not offer the form for a district that is closed', async () => {
  vi.mocked(useClientProfile).mockReturnValue({ profile: { district: 'Jaffna' } } as ReturnType<typeof useClientProfile>);
  renderFromHome();
  expect(await screen.findByRole('heading', { name: 'Applications are not open' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Pet\'s name *')).not.toBeInTheDocument();
});
