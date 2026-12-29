import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as hooks from '../hooks/usePets';
import PetRegistryPage from './PetRegistryPage';
import PetDetailPage from './PetDetailPage';

const renderPage = (page: React.ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);

describe('pet pages', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows loading and error states', () => {
    vi.spyOn(hooks, 'useAdminPets').mockReturnValue({ status: 'loading' });
    vi.spyOn(hooks, 'useAdminPet').mockReturnValue({ status: 'error' });
    renderPage(<PetRegistryPage />);
    renderPage(<PetDetailPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('sends only the filters that are set and shows the empty state', () => {
    const spy = vi.spyOn(hooks, 'useAdminPets');
    const ready: ReturnType<typeof hooks.useAdminPets> = { status: 'ready', data: { data: [], total: 0, page: 1, limit: 10 } };
    spy.mockReturnValue(ready);
    renderPage(<PetRegistryPage />);
    expect(spy).toHaveBeenLastCalledWith({ page: 1, limit: 10 });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'no such pet' } });
    expect(spy).toHaveBeenLastCalledWith({ page: 1, limit: 10, search: 'no such pet' });
    expect(screen.getByText('No pets found.')).toBeInTheDocument();
  });
});
