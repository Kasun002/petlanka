import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, type AxiosResponse } from 'axios';
import { AuthContext, AuthProvider } from '../context/AuthContext';
import AuthRoute from '../routes/AuthRoute';
import { useClientProfile } from '../hooks/useClientProfile';
import { logout } from '../services/api/auth';
import ProfilePage from './ProfilePage';

vi.mock('../hooks/useClientProfile');
vi.mock('../services/api/auth');

const profile = {
  id: '1', fullName: 'Nimal Silva', nic: '199512345678', phone: '+94771234567', email: null,
  province: 'Western', district: 'Colombo', city: 'Dehiwala', streetAddress: '1 Galle Road',
};
const save = vi.fn();
const clearAuth = vi.fn();

function setup(state: Partial<ReturnType<typeof useClientProfile>> = {}) {
  vi.mocked(useClientProfile).mockReturnValue({ profile, isLoading: false, isError: false, save, ...state });
  render(
    <AuthContext.Provider value={{ user: { id: '1', type: 'client' }, setAuth: vi.fn(), clearAuth }}>
      <MemoryRouter><ProfilePage /></MemoryRouter>
    </AuthContext.Provider>,
  );
  return userEvent.setup();
}

describe('ProfilePage', () => {
  beforeEach(() => vi.resetAllMocks());

  it('keeps logout reachable when the profile fails to load', async () => {
    const user = setup({ profile: null, isError: true });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /log out/i }));
    expect(clearAuth).toHaveBeenCalled();
  });

  it('clears the session even when the logout call fails', async () => {
    vi.mocked(logout).mockRejectedValue(new Error('offline'));
    const user = setup();
    await user.click(screen.getByRole('button', { name: /log out/i }));
    expect(logout).toHaveBeenCalled();
    expect(clearAuth).toHaveBeenCalled();
  });

  it('lands on Welcome after logout, not on the AuthRoute redirect', async () => {
    localStorage.setItem('user', JSON.stringify({ id: '1', type: 'client' }));
    vi.mocked(useClientProfile).mockReturnValue({ profile, isLoading: false, isError: false, save });
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route path="/" element={<p>welcome page</p>} />
            <Route path="/login" element={<p>login page</p>} />
            <Route path="/profile" element={<AuthRoute><ProfilePage /></AuthRoute>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: /log out/i }));
    expect(await screen.findByText('welcome page')).toBeInTheDocument();
  });

  it('saves only the contract fields, never phone or email', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: /edit profile/i }));
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    const { fullName, nic, province, district, city, streetAddress } = profile;
    expect(save).toHaveBeenCalledWith({ fullName, nic, province, district, city, streetAddress });
  });

  it('shows NIC already in use on a 409 and stays in the form', async () => {
    save.mockRejectedValue(new AxiosError('x', '409', undefined, null, { status: 409 } as AxiosResponse));
    const user = setup();
    await user.click(screen.getByRole('button', { name: /edit profile/i }));
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText(/already in use/i)).toBeInTheDocument();
  });
});
