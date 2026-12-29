import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ApplicationHistory from './ApplicationHistory';
import * as api from '../../services/api/applications';

describe('ApplicationHistory', () => {
  it('says the applications, not the pets, could not be loaded', async () => {
    vi.spyOn(api, 'getPetApplications').mockRejectedValue(new Error('500'));
    render(<ApplicationHistory petId="p1" />, { wrapper: MemoryRouter });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your applications. Please try again.');
  });
});
