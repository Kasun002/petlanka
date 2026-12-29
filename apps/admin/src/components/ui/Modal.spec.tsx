import { StrictMode, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Modal from './Modal';

function Host({ dismissable = true }: Readonly<{ dismissable?: boolean }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>opener</button>
      {open && (
        <Modal title="T" onClose={() => setOpen(false)} dismissable={dismissable}>
          <input aria-label="first" />
          <button type="button" onClick={() => setOpen(false)}>done</button>
        </Modal>
      )}
    </>
  );
}

const show = async (dismissable?: boolean) => {
  const user = userEvent.setup();
  render(<StrictMode><Host dismissable={dismissable} /></StrictMode>);
  await user.click(screen.getByRole('button', { name: 'opener' }));
  return user;
};

it('takes focus, keeps it inside, and gives it back on Escape', async () => {
  const user = await show();
  expect(screen.getByLabelText('first')).toHaveFocus();
  await user.tab();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  await user.tab({ shift: true });
  expect(screen.getByRole('button', { name: 'done' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'opener' })).toHaveFocus();
});

it('focuses the panel, not a button, when it must not be closed by accident', async () => {
  const user = await show(false);
  expect(screen.getByRole('dialog')).toHaveFocus();
  await user.keyboard('{Enter}{Escape}');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.tab({ shift: true });
  expect(screen.getByRole('button', { name: 'done' })).toHaveFocus();
});
