import { renderHook, waitFor } from '@testing-library/react';
import type { AdminPetQuery } from '@petlanka/types';
import { getPets } from '../services/api/pets';
import { useAdminPets } from './usePets';

vi.mock('../services/api/pets');

it('ignores a response that arrives after a newer query', async () => {
  const answers: ((total: number) => void)[] = [];
  vi.mocked(getPets).mockImplementation(
    () => new Promise((resolve) => answers.push((total) => resolve({ data: [], total, page: 1, limit: 10 }))),
  );
  const { result, rerender } = renderHook((q: AdminPetQuery) => useAdminPets(q), {
    initialProps: { search: 'a' },
  });
  rerender({ search: 'ab' });
  answers[1]?.(2);
  answers[0]?.(1);
  await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', data: { total: 2 } }));
});
