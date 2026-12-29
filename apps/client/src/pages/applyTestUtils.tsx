import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate, type InitialEntry } from 'react-router-dom';
import ApplyPage from './ApplyPage';

// The router renders a navigation in a React transition, after the click has returned:
// after anything that changes step or route, wait with `findBy…` for something only the target has.

export const pdf = new File(['%PDF'], 'vaccine.pdf', { type: 'application/pdf' });

export async function fillDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Pet\'s name *'), 'Milo');
  await user.type(screen.getByLabelText('Breed *'), 'Labrador');
  await user.type(screen.getByLabelText('Colour *'), 'Golden');
  await user.selectOptions(screen.getByLabelText(/^Sex \*/), 'Male');
  fireEvent.change(screen.getByLabelText('Date of birth *'), { target: { value: '2024-03-04' } });
  await user.type(screen.getByLabelText('Microchip number *'), 'LK900119284471');
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await screen.findByRole('radio', { name: /1 year/ });
}

/** Stands for the browser's Back and Forward buttons. */
function BrowserButtons() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>browser back</button>
      <button type="button" onClick={() => navigate(1)}>browser forward</button>
    </>
  );
}

/** Opens the last of the given entries, with /home behind them. */
export const renderFromHome = (...entries: InitialEntry[]) =>
  render(
    <MemoryRouter initialEntries={['/home', ...(entries.length ? entries : ['/apply'])]}>
      <Routes>
        <Route path="/home" element={<p>home page</p>} />
        <Route path="/apply" element={<><ApplyPage /><BrowserButtons /></>} />
      </Routes>
    </MemoryRouter>,
  );
