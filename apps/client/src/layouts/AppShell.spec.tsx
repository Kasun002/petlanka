import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AppShell from './AppShell';

describe('AppShell notifications', () => {
  // jsdom applies no CSS, so both the mobile and the web header are present, as in the real DOM.
  it.each([0, 1])('opens the clicked notification from header %i', (header) => {
    render(
      <AuthContext.Provider value={{ user: null, setAuth: vi.fn(), clearAuth: vi.fn() }}>
        <MemoryRouter initialEntries={['/home']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/home" element={<p>home</p>} />
              <Route path="/pets" element={<p>pets page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Notifications' })[header]!);
    const item = screen.getAllByRole('button', { name: /renew pet licences/i })[0]!;
    fireEvent.mouseDown(item);
    fireEvent.click(item);
    expect(screen.getByText('pets page')).toBeInTheDocument();
  });
});
