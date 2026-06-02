import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Profile, RecordingInfo } from '@/types';
import { clearProfile, getProfile, setProfile } from '@/lib/storage';

export function useProfile() {
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [scannedApi, setScannedApi] = useState<string | null>(null);
  const [scannedInfo, setScannedInfo] = useState<RecordingInfo | null>(null);
  const [bearerToken, setBearerToken] = useState('');

  useEffect(() => {
    setProfileState(getProfile());
  }, []);

  const hasBothScans = useMemo(
    () => Boolean(scannedApi && scannedInfo),
    [scannedApi, scannedInfo]
  );

  const save = useCallback(async () => {
    if (!scannedApi || !scannedInfo) return;
    const token = bearerToken.trim();
    const next: Profile = {
      apiEndpoint: scannedApi,
      orderNo: scannedInfo.orderNo,
      recordingNo: scannedInfo.recordingNo,
      locationCode: scannedInfo.locationCode,
      bearerToken: token ? token : null,
    };
    setProfile(next);
    setProfileState(next);
  }, [bearerToken, scannedApi, scannedInfo]);

  const clearSaved = useCallback(async () => {
    clearProfile();
    setProfileState(null);
  }, []);

  const resetScans = useCallback(() => {
    setScannedApi(null);
    setScannedInfo(null);
  }, []);

  return {
    profile,
    scannedApi,
    scannedInfo,
    bearerToken,
    setBearerToken,
    setScannedApi,
    setScannedInfo,
    hasBothScans,
    save,
    clearSaved,
    resetScans,
  };
}
