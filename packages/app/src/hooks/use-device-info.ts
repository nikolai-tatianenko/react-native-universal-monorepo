import { useEffect, useState } from 'react';
import { getPlatform, type DeviceInfo } from '@universal-ds/platform';

/** Device info from the host bridge (TurboModule, IPC, Rust or Web APIs). */
export function useDeviceInfo(): DeviceInfo | undefined {
  const [info, setInfo] = useState<DeviceInfo>();
  useEffect(() => {
    let active = true;
    void getPlatform()
      .getDeviceInfo()
      .then((next) => {
        if (active) setInfo(next);
      });
    return () => {
      active = false;
    };
  }, []);
  return info;
}
