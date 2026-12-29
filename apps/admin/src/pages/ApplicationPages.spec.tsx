import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, type AxiosResponse } from 'axios';
import * as api from '../services/api/applications';
import { applicationList, applications } from '../test/applicationFixtures';
import ApplicationsPage from './ApplicationsPage';
import ApplicationReviewPage from './ApplicationReviewPage';
import RequestInfoPage from './RequestInfoPage';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/applications/:id" element={<ApplicationReviewPage />} />
        <Route path="/applications/:id/request-info" element={<RequestInfoPage />} />
      </Routes>
    </MemoryRouter>,
  );

const [milo, coco] = [applications[0]!, applications[1]!];
const decided = { decidedAt: '2026-09-19T05:12:00.000Z', decidedBy: { id: 'me', name: 'Admin' } };

describe('application pages', () => {
  beforeEach(() => {
    vi.spyOn(api, 'getApplications').mockResolvedValue(applicationList);
    vi.spyOn(api, 'getApplication').mockImplementation((id) =>
      Promise.resolve(applications.find((a) => a.id === id) ?? null),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('starts on pending and sends only the filters that are set', async () => {
    const list = vi.mocked(api.getApplications);
    const user = userEvent.setup();
    renderAt('/applications');
    expect(await screen.findByRole('button', { name: 'Pending (2)' })).toHaveAttribute('aria-pressed', 'true');
    expect(list).toHaveBeenLastCalledWith({ page: 1, limit: 10, status: 'PENDING' });
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(list).toHaveBeenLastCalledWith({ page: 1, limit: 10 });
  });

  it('requests a document and a question, only once there is something to ask', async () => {
    const send = vi.spyOn(api, 'requestInfo').mockImplementation(() => {
      const sent = { ...coco, status: 'INFO_REQUIRED' as const, infoRequests: [{
        id: 'r1', message: 'm', documents: [], questions: [], answers: [],
        requestedAt: coco.submittedAt, respondBy: coco.submittedAt, respondedAt: null,
      }] };
      vi.mocked(api.getApplication).mockResolvedValue(sent);
      return Promise.resolve(sent);
    });
    const user = userEvent.setup();
    renderAt('/applications/app-1/request-info');
    const submit = await screen.findByRole('button', { name: 'Send request to applicant' });
    await user.click(submit);
    expect(screen.getByRole('alert')).toHaveTextContent('Tick a document or add a question');
    expect(send).not.toHaveBeenCalled();

    await user.click(screen.getByLabelText('Updated proof of address'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add a question/i }));
    await user.type(screen.getByLabelText('Question 1'), ' Where is Coco kept? ');
    await user.click(screen.getByLabelText('3 days'));
    await user.click(submit);
    expect(await screen.findByText('Information requests')).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith('app-1', expect.objectContaining({
      documents: ['ADDRESS_PROOF'], questions: ['Where is Coco kept?'], deadlineDays: 3,
    }));
  });

  it('downloads documents as opaque files and never opens them', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), 'blob:x'));
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const open = vi.spyOn(window, 'open');
    vi.spyOn(api, 'getDocument').mockResolvedValue(new Blob(['<script></script>'], { type: 'text/html' }));
    const user = userEvent.setup();
    renderAt('/applications/app-2');
    await user.click(await screen.findByRole('button', { name: /vaccination record/i }));
    expect(blobs[0]?.type).toBe('application/octet-stream');
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('PL-APP-2026-00002-vaccination.pdf');
    expect(open).not.toHaveBeenCalled();
  });

  it('rejects only with a reason', async () => {
    const reject = vi.spyOn(api, 'rejectApplication').mockResolvedValue({
      ...milo, ...decided, status: 'REJECTED', rejectionReason: 'Unreadable record',
    });
    const user = userEvent.setup();
    renderAt('/applications/app-2');
    await user.click(await screen.findByRole('button', { name: 'Reject application' }));
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('Enter a reason')).toBeInTheDocument();
    expect(reject).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Reason'), 'Unreadable record');
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText(/Rejected by Admin/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
  });

  it('approves only after a confirmation', async () => {
    const approve = vi.spyOn(api, 'approveApplication').mockResolvedValue({ ...milo, ...decided, status: 'APPROVED' });
    const user = userEvent.setup();
    renderAt('/applications/app-2');
    await user.click(await screen.findByRole('button', { name: 'Approve & issue licence' }));
    expect(screen.getByText(/cannot be undone/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(approve).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Approve & issue licence' }));
    await user.click(screen.getByRole('button', { name: 'Approve & issue' }));
    expect(await screen.findByText(/Approved by Admin/)).toBeInTheDocument();
    expect(approve).toHaveBeenCalledWith('app-2');
  });

  it('says the application changed when someone else decided it, and reloads it', async () => {
    const conflict = new AxiosError('x', '409', undefined, null, { status: 409 } as AxiosResponse);
    vi.spyOn(api, 'approveApplication').mockRejectedValue(conflict);
    const user = userEvent.setup();
    renderAt('/applications/app-2');
    await user.click(await screen.findByRole('button', { name: 'Approve & issue licence' }));
    await user.click(screen.getByRole('button', { name: 'Approve & issue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This application has changed');
    vi.mocked(api.getApplication).mockResolvedValue({ ...milo, ...decided, status: 'REJECTED' });
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText(/Rejected by Admin/)).toBeInTheDocument();
  });

  it('says a note could not be saved because the application was reassigned', async () => {
    const gone = new AxiosError('x', '404', undefined, null, { status: 404 } as AxiosResponse);
    vi.spyOn(api, 'saveReviewNotes').mockRejectedValue(gone);
    const user = userEvent.setup();
    renderAt('/applications/app-2');
    await user.click(await screen.findByRole('button', { name: 'Save notes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('may have been reassigned');
  });

  it('keys a repeated question in the history without React warnings', async () => {
    const error = vi.spyOn(console, 'error');
    vi.mocked(api.getApplication).mockResolvedValue({ ...milo, infoRequests: [{
      id: 'r1', message: 'm', documents: [], questions: ['Same?', 'Same?'], answers: ['a', 'b'],
      requestedAt: milo.submittedAt, respondBy: milo.submittedAt, respondedAt: milo.submittedAt,
    }] });
    renderAt('/applications/app-2');
    expect(await screen.findAllByText('Same?')).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
  });
});
