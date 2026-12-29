import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import api from './client';
import { submitApplication } from './applications';
import { setupInterceptors } from '../../interceptors/auth.interceptor';
import { refreshTokens } from './auth';

vi.mock('./auth');

const file = new File(['%PDF'], 'v.pdf', { type: 'application/pdf' });

it('sends multipart, and resends the same submission after a token refresh', async () => {
  localStorage.setItem('accessToken', 'old');
  localStorage.setItem('refreshToken', 'r');
  vi.mocked(refreshTokens).mockResolvedValue({ accessToken: 'new', refreshToken: 'r2', expiresIn: 900 });
  const sent: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    sent.push(config);
    const response = { data: {}, status: sent.length === 1 ? 401 : 201, statusText: '', headers: {}, config };
    if (sent.length === 1) throw new AxiosError('expired', undefined, config, null, response);
    return response;
  };
  api.defaults.adapter = adapter;
  setupInterceptors();

  await submitApplication(
    {
      submissionId: 'one-per-form', name: 'Milo', species: 'Dog', breed: 'Mix', colour: 'Tan', sex: 'Male',
      sterilised: false, dob: '2024-01-01', microchip: 'LK900119', licenceType: 'ONE_YEAR', paymentMethod: 'CARD',
    },
    { vaccination: file, photo: null },
  );

  expect(sent).toHaveLength(2);
  for (const config of sent) {
    const body = config.data as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('submissionId')).toBe('one-per-form');
    expect(body.get('sterilised')).toBe('false');
    expect(body.has('photo')).toBe(false);
    expect(config.headers.getContentType()).toBe('multipart/form-data');
  }
  expect(sent[1]?.headers.Authorization).toBe('Bearer new');
});
