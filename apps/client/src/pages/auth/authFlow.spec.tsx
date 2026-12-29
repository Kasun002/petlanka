import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { verifyOtp, requestOtp, registerClient } from '../../services/api/auth';
import WelcomePage from './WelcomePage';
import LoginPage from './LoginPage';
import OtpVerifyPage from './OtpVerifyPage';
import RegisterPage from './RegisterPage';

vi.mock('../../services/api/auth');

const otpState = { identifier: '+94771234567', type: 'phone' };

function setup(path: string, state?: unknown) {
  render(
    <AuthContext.Provider value={{ user: null, setAuth: vi.fn(), clearAuth: vi.fn() }}>
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/verify" element={<OtpVerifyPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return userEvent.setup();
}

const tooMany = { isAxiosError: true, response: { status: 429 } };

describe('client auth flow', () => {
  it('says to request a new code after too many wrong attempts', async () => {
    vi.mocked(verifyOtp).mockRejectedValueOnce(tooMany);
    const user = setup('/login/verify', otpState);
    for (const box of screen.getAllByRole('textbox')) await user.type(box, '1');
    await user.click(screen.getByRole('button', { name: /verify/i }));
    expect(await screen.findByText(/too many attempts/i)).toBeInTheDocument();
  });

  it('says to wait when resending is rate limited', async () => {
    vi.mocked(requestOtp).mockRejectedValueOnce(tooMany);
    const user = setup('/login/verify', otpState);
    await user.click(screen.getByRole('button', { name: /resend/i }));
    expect(await screen.findByText(/too many code requests/i)).toBeInTheDocument();
  });

  it('says to wait when requesting a code is rate limited', async () => {
    vi.mocked(requestOtp).mockRejectedValueOnce(tooMany);
    const user = setup('/login');
    await user.type(screen.getByRole('textbox'), '771234567');
    await user.click(screen.getByRole('button', { name: /send one-time code/i }));
    expect(await screen.findByText(/too many code requests/i)).toBeInTheDocument();
  });

  it('takes a guest who chose Sign Up to a create-account verification step', async () => {
    const user = setup('/');
    await user.click(screen.getByRole('button', { name: /sign up/i }));
    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();
  });

  it('clears the OTP error while a new code is typed, then shows the verified number on register', async () => {
    vi.mocked(verifyOtp)
      .mockRejectedValueOnce(new Error('bad'))
      .mockResolvedValue({ accessToken: 'a', refreshToken: 'r', expiresIn: 1, isNewUser: true });
    const user = setup('/login/verify', otpState);
    const boxes = screen.getAllByRole('textbox');
    for (const box of boxes) await user.type(box, '1');
    await user.click(screen.getByRole('button', { name: /verify/i }));
    expect(await screen.findByText(/invalid or expired/i)).toBeInTheDocument();
    await user.clear(boxes[5]!);
    expect(screen.queryByText(/invalid or expired/i)).not.toBeInTheDocument();
    await user.type(boxes[5]!, '2');
    await user.click(screen.getByRole('button', { name: /verify/i }));
    expect(await screen.findByDisplayValue(otpState.identifier)).toHaveAttribute('readonly');
  });

  it('registers without requiring or sending a phone or email', async () => {
    vi.mocked(registerClient).mockResolvedValue({ id: '1', fullName: 'Nimal' });
    const user = setup('/register', otpState);
    await user.type(screen.getByPlaceholderText(/full name/i), 'Nimal');
    await user.type(screen.getByPlaceholderText(/nic/i), '199512345678');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Province' }), 'Western');
    await user.selectOptions(screen.getByRole('combobox', { name: 'District' }), 'Colombo');
    await user.selectOptions(screen.getByRole('combobox', { name: 'City' }), 'Dehiwala');
    await user.type(screen.getByRole('textbox', { name: 'Street Address' }), '1 Galle Road');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(registerClient).toHaveBeenCalledWith({
      fullName: 'Nimal', nic: '199512345678', province: 'Western', district: 'Colombo', city: 'Dehiwala', streetAddress: '1 Galle Road',
    });
  });
});
