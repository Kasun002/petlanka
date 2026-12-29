import { useEffect, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import type { ClientProfile, UpdateClientProfileRequest } from '@petlanka/types';
import { getProfile, updateProfile } from '../services/api/profile';

interface ClientProfileState {
  profile: ClientProfile | null;
  isLoading: boolean;
  isError: boolean;
  /** Rejects with the API error on failure. */
  save: (update: UpdateClientProfileRequest) => Promise<void>;
}

/** Owned by AppShell, so the header and the Profile page always show the same data. */
export function useLoadClientProfile(enabled: boolean): ClientProfileState {
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [isError, setIsError] = useState(false);
  const { pathname } = useLocation();
  // Until a load succeeds, navigating tries again.
  const retryKey = profile ? null : pathname;

  useEffect(() => {
    if (!enabled || retryKey === null) return;
    let ignore = false;
    setIsError(false);
    getProfile().then(
      (data) => { if (!ignore) setProfile(data); },
      () => { if (!ignore) setIsError(true); },
    );
    return () => { ignore = true; };
  }, [enabled, retryKey]);

  const save = async (update: UpdateClientProfileRequest) => setProfile(await updateProfile(update));
  return { profile, isLoading: !profile && !isError, isError, save };
}

export const useClientProfile = () => useOutletContext<ClientProfileState>();
