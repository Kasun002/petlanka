import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AUTH_EXPIRED_EVENT } from '../interceptors/auth.interceptor';
import * as api from '../services/api/applications';
import { clearDrafts } from '../services/drafts';
import { applications } from '../test/applicationFixtures';
import RequestInfoPage from './RequestInfoPage';

const coco = applications[1]!;
const form = `/applications/${coco.id}/request-info`;

function Controls() {
  const navigate = useNavigate();
  const { clearAuth } = useAuth();
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>browser back</button>
      <button type="button" onClick={() => navigate(1)}>browser forward</button>
      <button type="button" onClick={clearAuth}>log out</button>
    </>
  );
}

const open = () =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[`/applications/${coco.id}`, form]}>
        <Controls />
        <Routes>
          <Route path="/applications/:id" element={<Link to={form}>open again</Link>} />
          <Route path="/applications/:id/request-info" element={<RequestInfoPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

const user = userEvent.setup();
const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
const message = () => screen.findByLabelText('Message to applicant');
const proof = () => screen.getByLabelText('Updated proof of address');

async function fill() {
  await user.clear(await message());
  await user.type(screen.getByLabelText('Message to applicant'), 'Please send it');
  await user.click(proof());
  await click(/add a question/i);
  await user.type(screen.getByLabelText('Question 1'), 'Where?');
  await user.click(screen.getByLabelText('3 days'));
}

async function leaveAndReturn() {
  await user.click(screen.getByRole('link', { name: 'Back' }));
  await user.click(await screen.findByRole('link', { name: 'open again' }));
  await message();
}

function expectEmpty() {
  expect((screen.getByLabelText('Message to applicant') as HTMLTextAreaElement).value).toMatch(/^Hi /);
  expect(proof()).not.toBeChecked();
  expect(screen.queryByLabelText('Question 1')).not.toBeInTheDocument();
  expect(screen.getByLabelText('7 days')).toBeChecked();
}

describe('request draft', () => {
  beforeEach(() => {
    clearDrafts();
    vi.spyOn(api, 'getApplication').mockResolvedValue(coco);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps everything through Back, Forward and the in-page back link', async () => {
    open();
    await fill();
    await click('browser back');
    await screen.findByRole('link', { name: 'open again' });
    await click('browser forward');
    expect(await message()).toHaveValue('Please send it');
    expect(proof()).toBeChecked();
    expect(screen.getByLabelText('Question 1')).toHaveValue('Where?');
    expect(screen.getByLabelText('3 days')).toBeChecked();

    await user.click(screen.getByRole('link', { name: 'Back' }));
    await user.click(await screen.findByRole('link', { name: 'open again' }));
    expect(await message()).toHaveValue('Please send it');
  });

  it('is discarded by Cancel', async () => {
    open();
    await fill();
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(await screen.findByRole('link', { name: 'open again' }));
    await message();
    expectEmpty();
  });

  it('remembers a removed question as removed', async () => {
    open();
    await fill();
    await click('Remove question 1');
    await leaveAndReturn();
    expect(proof()).toBeChecked();
    expect(screen.queryByLabelText('Question 1')).not.toBeInTheDocument();
  });

  it('is gone once sent', async () => {
    vi.spyOn(api, 'requestInfo').mockResolvedValue(coco);
    open();
    await fill();
    await click('Send request to applicant');
    await user.click(await screen.findByRole('link', { name: 'open again' }));
    await message();
    expectEmpty();
  });

  it('is not carried over after another request was made on the application', async () => {
    open();
    await fill();
    vi.mocked(api.getApplication).mockResolvedValue({ ...coco, infoRequests: [{
      id: 'r9', message: 'm', documents: [], questions: [], answers: [],
      requestedAt: coco.submittedAt, respondBy: coco.submittedAt, respondedAt: coco.submittedAt,
    }] });
    await leaveAndReturn();
    expectEmpty();
  });

  it.each([
    ['logout', () => click('log out')],
    ['session expiry', async () => act(() => void window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT)))],
    ['a sign-out in another tab', async () =>
      act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'user' })))],
  ])('is gone after %s', async (_name, end) => {
    open();
    await fill();
    await user.click(screen.getByRole('link', { name: 'Back' }));
    await end();
    await user.click(screen.getByRole('link', { name: 'open again' }));
    await message();
    expectEmpty();
  });
});
