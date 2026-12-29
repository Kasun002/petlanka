import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { usePet, usePets } from '../hooks/usePets';
import type { Pet } from '@petlanka/types';
import PetsPage from './PetsPage';
import PetDetailPage from './PetDetailPage';

vi.mock('../hooks/usePets');

const pet = (name: string, status: Pet['status']): Pet => ({
  id: name, name, status, species: 'Dog', breed: 'Mix', colour: null, sex: 'Male', sterilised: false,
  dob: '2022-01-01', microchip: null, city: 'Colombo', district: 'Colombo',
  licenceNumber: null, licenceType: null, licenceIssuedAt: null, licenceExpiresAt: null,
});

const renderPage = (page: React.ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);

describe('pet pages', () => {
  it('shows loading, error and empty states on the list', () => {
    vi.mocked(usePets).mockReturnValue({ status: 'loading' });
    const { unmount } = renderPage(<PetsPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    unmount();

    vi.mocked(usePets).mockReturnValue({ status: 'error' });
    const second = renderPage(<PetsPage />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    second.unmount();

    vi.mocked(usePets).mockReturnValue({ status: 'ready', data: [] });
    renderPage(<PetsPage />);
    expect(screen.getByText('No pets registered yet')).toBeInTheDocument();
  });

  it('filters the list by status tab', async () => {
    vi.mocked(usePets).mockReturnValue({ status: 'ready', data: [pet('Rocky', 'EXPIRES'), pet('Simba', 'ACTIVE')] });
    renderPage(<PetsPage />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Expiring soon' }));
    expect(screen.getByText('Rocky')).toBeInTheDocument();
    expect(screen.queryByText('Simba')).not.toBeInTheDocument();
  });

  it('says so when the pet does not exist', () => {
    vi.mocked(usePet).mockReturnValue({ status: 'ready', data: null });
    renderPage(<PetDetailPage />);
    expect(screen.getByText('Pet not found.')).toBeInTheDocument();
  });
});
