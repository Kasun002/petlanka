import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, type AxiosResponse } from 'axios';
import { AuthProvider } from '../../context/AuthContext';
import { adminLogin } from '../../services/api/auth';
import LoginPage from './LoginPage';

vi.mock('../../services/api/auth');

const httpError = (status: number) =>
  new AxiosError('x', String(status), undefined, null, { status } as AxiosResponse);

it.each([
  ['429', httpError(429), 'Too many attempts. Try again in a few minutes.'],
  ['401', httpError(401), 'Invalid email or password'],
  ['500', httpError(500), 'Could not sign in. Please try again.'],
  ['a network error', new AxiosError('Network Error'), 'Could not sign in. Please try again.'],
])('explains a sign-in refused with %s', async (_, error, message) => {
  vi.mocked(adminLogin).mockRejectedValue(error);
  const user = userEvent.setup();
  render(<MemoryRouter><AuthProvider><LoginPage /></AuthProvider></MemoryRouter>);

  await user.type(screen.getByPlaceholderText('Work email'), 'a@petlanka.lk');
  await user.type(screen.getByPlaceholderText('Password'), 'not-a-real-one');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
});
