import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as api from '../services/api/applications';
import { infoRequired } from '../test/applicationFixtures';
import ApplicationDetailPage from './ApplicationDetailPage';
import RespondRequestPage from './RespondRequestPage';
import { pdf } from './applyTestUtils';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/applications/:id" element={<ApplicationDetailPage />} />
        <Route path="/applications/:id/respond" element={<RespondRequestPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('application pages', () => {
  beforeEach(() => {
    vi.spyOn(api, 'getApplication').mockResolvedValue(infoRequired);
  });
  afterEach(() => vi.restoreAllMocks());

  it('needs every document and answer, then sends them and shows the application', async () => {
    const send = vi.spyOn(api, 'respondToRequest').mockResolvedValue(infoRequired);
    const user = userEvent.setup();
    renderAt('/applications/app-1/respond');
    const submit = await screen.findByRole('button', { name: 'Submit response' });
    await user.click(submit);
    expect(screen.getAllByText('Add this document')).toHaveLength(2);
    expect(screen.getAllByText('Answer this question')).toHaveLength(2);
    expect(send).not.toHaveBeenCalled();

    await user.upload(screen.getByLabelText('Clearer photo of microchip certificate'), pdf);
    await user.upload(screen.getByLabelText('Proof of sterilisation (vet certificate)'), pdf);
    await user.type(screen.getByLabelText(/imported or locally born/), ' Locally born ');
    await user.type(screen.getByLabelText(/exact address/), 'Park Road');
    await user.click(submit);

    expect(await screen.findByText('Response sent. An officer will review it.')).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith(
      'app-1',
      { requestId: 'r1', answers: ['Locally born', 'Park Road'] },
      { MICROCHIP_CERTIFICATE: pdf, STERILISATION_PROOF: pdf },
    );
  });

  it('shows the rejection reason and no action', async () => {
    vi.mocked(api.getApplication).mockResolvedValue({
      ...infoRequired, status: 'REJECTED', rejectionReason: 'Unreadable record',
    });
    renderAt('/applications/x');
    expect(await screen.findByText('Unreadable record')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Respond now' })).not.toBeInTheDocument();
  });

  // Requests stored before the API removed repeats can still hold the same question twice.
  it('keys a repeated question without React warnings', async () => {
    const error = vi.spyOn(console, 'error');
    const request = { ...infoRequired.infoRequests[0]!, questions: ['Same?', 'Same?'] };
    vi.mocked(api.getApplication).mockResolvedValue({ ...infoRequired, infoRequests: [request] });
    renderAt('/applications/app-1/respond');
    expect(await screen.findAllByLabelText('Same?')).toHaveLength(2);
    vi.mocked(api.getApplication).mockResolvedValue({
      ...infoRequired, status: 'PENDING',
      infoRequests: [{ ...request, answers: ['a', 'b'], respondedAt: request.requestedAt }],
    });
    renderAt('/applications/app-2');
    expect(await screen.findAllByText('Same?', { selector: 'dt' })).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
  });
});
