import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { RoleName } from '@petlanka/types';
import { AuthProvider } from '../../context/AuthContext';
import * as applications from '../../services/api/applications';
import * as pets from '../../services/api/pets';
import * as insights from '../../services/api/insights';
import { clearOwnerSearch, peekOwnerSearch } from '../../services/ownerSearch';
import { applicationList } from '../../test/applicationFixtures';
import { owners, petList } from '../../test/searchFixtures';
import GlobalSearch from './GlobalSearch';

vi.mock('../../services/api/applications');
vi.mock('../../services/api/pets');
vi.mock('../../services/api/insights');

function Where() {
  const { pathname, search, state } = useLocation();
  return (
    <>
      <p data-testid="where">{pathname + search}</p>
      <p data-testid="state">{JSON.stringify(state)}</p>
    </>
  );
}

const open = (role: RoleName = RoleName.ADMIN) => {
  localStorage.setItem('user', JSON.stringify({ id: 'me', type: 'admin', role }));
  render(<MemoryRouter><AuthProvider><GlobalSearch /><Where /></AuthProvider></MemoryRouter>);
  return screen.getByRole('combobox');
};
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const key = (input: HTMLElement, name: string) => fireEvent.keyDown(input, { key: name });
const where = () => screen.getByTestId('where').textContent;

beforeEach(() => {
  localStorage.clear();
  clearOwnerSearch();
  vi.clearAllMocks();
  vi.mocked(applications.getApplications).mockResolvedValue(applicationList);
  vi.mocked(pets.getPets).mockResolvedValue(petList);
  vi.mocked(insights.getOwners).mockResolvedValue(owners);
});

it('asks once for the typed term and lists five at most per group', async () => {
  const input = open();
  type(input, 'm');
  type(input, ' mi ');
  expect(screen.getByRole('status')).toHaveTextContent('Searching');
  expect(await screen.findByRole('group', { name: 'Applications' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Pet Registry' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Owners' })).toBeInTheDocument();
  for (const get of [applications.getApplications, pets.getPets, insights.getOwners]) {
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith({ search: 'mi', limit: 5 });
  }
});

it.each([
  [/PL-APP-2026-00002/, '/applications/app-2', ''],
  [/Rex/, '/pets/pet-9', ''],
  [/Nimal Perera/, '/owners', 'a&b'],
])('opens %s', async (name, target, handedOver) => {
  const input = open();
  type(input, 'a&b');
  fireEvent.click(await screen.findByRole('option', { name }));
  expect(where()).toBe(target);
  // the term may be a NIC or phone number: memory only, never the address or history
  expect(screen.getByTestId('state')).toHaveTextContent('null');
  expect(peekOwnerSearch()).toBe(handedOver);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(input).toHaveValue('');
});

it('is driven by the arrows, Enter and Escape', async () => {
  const input = open();
  type(input, 'mi');
  const options = await screen.findAllByRole('option');
  expect(options[0]).toHaveAttribute('aria-selected', 'true');
  key(input, 'ArrowUp');
  expect(input).toHaveAttribute('aria-activedescendant', options[options.length - 1]?.id);
  key(input, 'ArrowDown');
  key(input, 'ArrowDown');
  expect(options[1]).toHaveAttribute('aria-selected', 'true');
  key(input, 'Escape');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  key(input, 'ArrowDown');
  key(input, 'Enter');
  // reopening keeps the highlight
  expect(where()).toBe('/applications/app-1');
});

it('never asks a reviewer for owners', async () => {
  const input = open(RoleName.MODERATOR);
  type(input, 'mi');
  expect(await screen.findByRole('group', { name: 'Applications' })).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Owners' })).not.toBeInTheDocument();
  expect(insights.getOwners).not.toHaveBeenCalled();
});

it('says when nothing matches', async () => {
  vi.mocked(applications.getApplications).mockResolvedValue({ ...applicationList, data: [] });
  vi.mocked(pets.getPets).mockResolvedValue({ ...petList, data: [] });
  vi.mocked(insights.getOwners).mockResolvedValue({ ...owners, data: [] });
  type(open(), 'zz');
  await vi.waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No results found.'));
});

it('announces in a status region that is there before its text', async () => {
  const input = open();
  const region = screen.getByRole('status');
  expect(region).toBeEmptyDOMElement();
  type(input, 'mi');
  expect(region).toHaveTextContent('Searching');
  await screen.findAllByRole('option');
  expect(screen.getByRole('status')).toBe(region);
  expect(region).toBeEmptyDOMElement();
});

it('ignores keys that belong to an input-method composition', async () => {
  const input = open();
  type(input, 'mi');
  const options = await screen.findAllByRole('option');
  for (const name of ['ArrowDown', 'Escape', 'Enter']) {
    fireEvent.keyDown(input, { key: name, isComposing: true });
  }
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 }); // Safari's committing Enter
  expect(options[0]).toHaveAttribute('aria-selected', 'true');
  expect(where()).toBe('/');
});

it('says when the search fails', async () => {
  vi.mocked(pets.getPets).mockRejectedValue(new Error('down'));
  type(open(), 'mi');
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not search');
});

it('keeps the newer answer when an earlier one arrives late', async () => {
  let answerOld: (v: typeof petList) => void = () => {};
  vi.mocked(pets.getPets).mockReturnValueOnce(new Promise((resolve) => { answerOld = resolve; }));
  vi.mocked(pets.getPets).mockResolvedValue({ ...petList, data: [] });
  const input = open();
  type(input, 'old');
  await vi.waitFor(() => expect(pets.getPets).toHaveBeenCalledTimes(1));
  type(input, 'new');
  await screen.findByRole('group', { name: 'Applications' });
  await act(async () => answerOld(petList));
  expect(screen.queryByRole('option', { name: /Rex/ })).not.toBeInTheDocument();
});

it('closes when focus leaves and asks nothing for an empty box', async () => {
  const input = open();
  type(input, '   ');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  type(input, 'mi');
  await screen.findAllByRole('option');
  fireEvent.blur(input);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(applications.getApplications).toHaveBeenCalledTimes(1);
});
