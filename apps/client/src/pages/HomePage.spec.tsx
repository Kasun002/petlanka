import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as settingsApi from '../services/api/settings';
import { appSettings } from '../test/settingsFixtures';
import HomePage from './HomePage';

vi.mock('../services/api/settings');

describe('HomePage', () => {
  it('renders pet and notification sections', () => {
    vi.mocked(settingsApi.getSettings).mockResolvedValue(appSettings);
    render(<MemoryRouter><HomePage /></MemoryRouter>);
    expect(screen.getAllByRole('heading', { name: /my pets/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('heading', { name: /notifications/i }).length).toBeGreaterThan(0);
  });

  it('offers only the contact details that are set', async () => {
    vi.mocked(settingsApi.getSettings).mockResolvedValue({ ...appSettings, supportPhone: '011 234 5678' });
    render(<MemoryRouter><HomePage /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: '011 234 5678' })).toHaveAttribute('href', 'tel:0112345678');
    expect(screen.queryByRole('link', { name: /@/ })).not.toBeInTheDocument();
  });
});
