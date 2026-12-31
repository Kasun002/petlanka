import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ApplyPage from './ApplyPage';
import * as api from '../services/api/applications';
import { fillDetails, pdf } from './applyTestUtils';
import * as settingsApi from '../services/api/settings';
import { appSettings } from '../test/settingsFixtures';

vi.mock('../services/api/settings');

beforeEach(() => vi.mocked(settingsApi.getSettings).mockResolvedValue(appSettings));

vi.mock('../hooks/useClientProfile', () => ({ useClientProfile: () => ({ profile: null }) }));

describe('apply flow', () => {
  const renderPage = () => render(<MemoryRouter><ApplyPage /></MemoryRouter>);

  it('requires every pet field and rejects a bad microchip', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText('Microchip number *'), 'abc');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByText('Enter the date of birth')).toBeInTheDocument();
    expect(screen.getByText('Select the sex')).toBeInTheDocument();
    expect(screen.getByText(/Use 8 to 30/)).toBeInTheDocument();
  });

  it('prices by sterilisation, checks files and submits with the vaccination record', async () => {
    const submit = vi.spyOn(api, 'submitApplication').mockResolvedValue({
      id: 'a', number: 'PL-APP-2026-00001', status: 'PENDING', pet: { id: 'p', name: 'Milo', species: 'Dog' },
      licenceType: 'THREE_YEAR', fee: 4050, paymentMethod: 'CARD', mockPayment: true,
      paidAt: '2026-01-01', submittedAt: '2026-01-01', updatedAt: '2026-01-01', documents: [],
      decidedAt: null, rejectionReason: null, infoRequests: [],
    });
    const user = userEvent.setup({ applyAccept: false });
    renderPage();
    await user.click(screen.getByLabelText('Sterilised'));
    await fillDetails(user);
    expect(screen.getByRole('radio', { name: /1 year/ })).toHaveAccessibleName(/1,500/);
    expect(document.querySelector('input[type=text], input[type=tel], input[type=number]')).toBeNull();

    await user.click(screen.getByRole('button', { name: /pay & submit/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add the vaccination record');

    const record = screen.getByLabelText('Vaccination record');
    await user.upload(record, new File(['x'], 'a.exe', { type: 'application/x-msdownload' }));
    expect(screen.getByText('This file type is not allowed')).toBeInTheDocument();
    const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'big.pdf', { type: 'application/pdf' });
    await user.upload(record, big);
    expect(screen.getByText('The file is larger than 4MB')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();

    await user.upload(record, pdf);
    await user.click(screen.getByRole('button', { name: /pay & submit/i }));
    expect(await screen.findByRole('heading', { name: 'Application submitted!' })).toBeInTheDocument();
    expect(screen.getByText('Rs. 4,050')).toBeInTheDocument();
    expect(screen.getByText(/no money was taken/)).toBeInTheDocument();
    expect(screen.queryByText(/received your payment/)).not.toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ sterilised: true, dob: '2024-03-04', licenceType: 'THREE_YEAR', paymentMethod: 'CARD' }),
      { vaccination: pdf, photo: null },
      expect.any(Function),
    );
  });

  it('shows a failure and retries with the same submission id', async () => {
    const submit = vi.spyOn(api, 'submitApplication').mockRejectedValue(new Error('offline'));
    submit.mockClear();
    const user = userEvent.setup();
    renderPage();
    await fillDetails(user);
    await user.upload(screen.getByLabelText('Vaccination record'), pdf);
    const pay = screen.getByRole('button', { name: /pay & submit/i });
    await user.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await user.click(pay);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1]?.[0].submissionId).toBe(submit.mock.calls[0]?.[0].submissionId);
  });
});
