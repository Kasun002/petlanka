import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AUTH_EXPIRED_EVENT } from '../interceptors/auth.interceptor';
import * as api from '../services/api/applications';
import { clearDrafts } from '../services/drafts';
import { infoRequired } from '../test/applicationFixtures';
import RespondRequestPage from './RespondRequestPage';
import { pdf } from './applyTestUtils';

function History() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>browser back</button>
      <button type="button" onClick={() => navigate(1)}>browser forward</button>
    </>
  );
}

const open = () =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/applications/app-1', '/applications/app-1/respond']}>
        <History />
        <Routes>
          <Route path="/applications/:id" element={<Link to="/applications/app-1/respond">open again</Link>} />
          <Route path="/applications/:id/respond" element={<RespondRequestPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

const user = userEvent.setup();
const click = (name: string) => user.click(screen.getByRole('button', { name }));
const answer = () => screen.findByLabelText(/imported or locally born/);
const certificate = 'Clearer photo of microchip certificate';

async function fill() {
  await user.type(await answer(), 'Locally born');
  await user.upload(screen.getByLabelText(certificate), pdf);
}

/** Leaves by the page's own Back link and opens the form again. */
async function leaveAndReturn() {
  await user.click(screen.getByRole('link', { name: 'Back' }));
  await user.click(await screen.findByRole('link', { name: 'open again' }));
}

describe('response draft', () => {
  beforeEach(() => {
    clearDrafts();
    vi.spyOn(api, 'getApplication').mockResolvedValue(infoRequired);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps text and files through Back, Forward and the in-page back link', async () => {
    open();
    await fill();
    await click('browser back');
    await screen.findByRole('link', { name: 'open again' });
    await click('browser forward');
    expect(await answer()).toHaveValue('Locally born');
    expect(screen.getByText('vaccine.pdf')).toBeInTheDocument();

    await leaveAndReturn();
    expect(await answer()).toHaveValue('Locally born');
    expect(screen.getByText('vaccine.pdf')).toBeInTheDocument();
  });

  it('is gone once sent', async () => {
    vi.spyOn(api, 'respondToRequest').mockResolvedValue(infoRequired);
    open();
    await fill();
    await user.upload(screen.getByLabelText('Proof of sterilisation (vet certificate)'), pdf);
    await user.type(screen.getByLabelText(/exact address/), 'Park Road');
    await click('Submit response');
    await user.click(await screen.findByRole('link', { name: 'open again' }));
    expect(await answer()).toHaveValue('');
    expect(screen.queryByText('vaccine.pdf')).not.toBeInTheDocument();
  });

  it('is not carried over to a new request', async () => {
    open();
    await fill();
    vi.mocked(api.getApplication).mockResolvedValue({
      ...infoRequired, infoRequests: [{ ...infoRequired.infoRequests[0]!, id: 'r2' }],
    });
    await leaveAndReturn();
    expect(await answer()).toHaveValue('');
    expect(screen.queryByText('vaccine.pdf')).not.toBeInTheDocument();
  });

  it('is gone when another tab signs out', async () => {
    open();
    await fill();
    await user.click(screen.getByRole('link', { name: 'Back' }));
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'user' })));
    await user.click(screen.getByRole('link', { name: 'open again' }));
    expect(await answer()).toHaveValue('');
  });

  it('is gone when the session expires', async () => {
    open();
    await fill();
    await user.click(screen.getByRole('link', { name: 'Back' }));
    act(() => void window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT)));
    await user.click(screen.getByRole('link', { name: 'open again' }));
    expect(await answer()).toHaveValue('');
    expect(screen.queryByText('vaccine.pdf')).not.toBeInTheDocument();
  });
});
