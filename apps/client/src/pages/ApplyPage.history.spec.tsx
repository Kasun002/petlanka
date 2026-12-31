import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fillDetails, pdf, renderFromHome } from './applyTestUtils';
import * as api from '../services/api/applications';
import * as settingsApi from '../services/api/settings';
import { appSettings } from '../test/settingsFixtures';

vi.mock('../services/api/settings');

beforeEach(() => vi.mocked(settingsApi.getSettings).mockResolvedValue(appSettings));

vi.mock('../hooks/useClientProfile', () => ({ useClientProfile: () => ({ profile: null }) }));

const nameField = () => screen.findByLabelText('Pet\'s name *');
const onStep2 = () => screen.findByLabelText('Vaccination record');

describe('apply flow history', () => {
  it('goes back and forward between the steps, keeping the values and files', async () => {
    const user = userEvent.setup();
    renderFromHome();
    await fillDetails(user);
    await user.upload(screen.getByLabelText('Vaccination record'), pdf);

    await user.click(screen.getByRole('button', { name: 'browser back' }));
    expect(await nameField()).toHaveValue('Milo');
    await user.click(screen.getByRole('button', { name: 'browser forward' }));
    expect(await screen.findByText('vaccine.pdf')).toBeInTheDocument();

    // the in-page back button goes the same way, and from step 1 leaves the flow
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await nameField()).toHaveValue('Milo');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  it('opened at ?step=2, the in-page back button still returns to step 1', async () => {
    const user = userEvent.setup();
    renderFromHome('/apply?step=2');
    await nameField();
    await fillDetails(user);
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await nameField()).toHaveValue('Milo');
  });

  it('reloaded on step 2, returns to the step 1 entry without leaving a dead one behind', async () => {
    const user = userEvent.setup();
    renderFromHome('/apply', { pathname: '/apply', search: '?step=2', state: { fromContinue: true } });
    await nameField();
    await user.click(screen.getByRole('button', { name: 'browser back' }));
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  it('submits what step 1 holds after an edit and browser Forward', async () => {
    const submit = vi.spyOn(api, 'submitApplication').mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    renderFromHome();
    await fillDetails(user);
    await user.click(screen.getByRole('button', { name: 'browser back' }));
    await user.clear(await nameField());
    await user.type(screen.getByLabelText('Pet\'s name *'), 'Rex');
    await user.click(screen.getByRole('button', { name: 'browser forward' }));

    // the edit is not confirmed yet, so Forward does not show step 2 with the old name
    expect(await nameField()).toHaveValue('Rex');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.upload(await onStep2(), pdf);
    await user.click(screen.getByRole('button', { name: /pay & submit/i }));
    expect(submit.mock.calls[0]?.[0].name).toBe('Rex');
  });
});
