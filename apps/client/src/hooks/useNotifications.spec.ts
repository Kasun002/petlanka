import { act, renderHook } from '@testing-library/react';
import * as api from '../services/api/notifications';
import { useNotifications } from './useNotifications';

vi.mock('../services/api/notifications');

it('asks for nothing more once it is gone', async () => {
  vi.mocked(api.getNotifications).mockReturnValue(new Promise(() => {}));
  let finishMark = () => {};
  vi.mocked(api.markNotificationRead).mockReturnValue(
    new Promise((resolve) => {
      finishMark = () => resolve({} as never);
    }),
  );
  const { result, unmount } = renderHook(() => useNotifications(true, '/'));
  act(() => result.current.markRead('n1'));
  unmount();
  await act(async () => finishMark());

  expect(api.getNotifications).toHaveBeenCalledTimes(1);
});
