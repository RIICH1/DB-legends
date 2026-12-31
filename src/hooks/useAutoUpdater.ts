import { useCallback, useEffect, useState } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { CapacitorUpdater, type DownloadEvent } from '@capgo/capacitor-updater';

export const OTA_MANIFEST_URL =
  'https://raw.githubusercontent.com/RIICH1/DB-legends/updates/manifest.json';

interface UpdateManifest {
  version: string;
  url: string;
  checksum?: string;
  autoUpdate?: boolean;
}

export type UpdaterStatus = 'idle' | 'downloading' | 'ready';

export interface AutoUpdaterState {
  status: UpdaterStatus;
  progress: number;
  pendingVersion: string | null;
  restartApp: () => Promise<void>;
}

function parseSemver(version: string): [number, number, number] | null {
  const match = version.trim().match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isNewerVersion(candidate: string, current: string): boolean {
  const a = parseSemver(candidate);
  const b = parseSemver(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function isValidManifest(raw: unknown): raw is UpdateManifest {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.version === 'string' &&
    obj.version.trim().length > 0 &&
    typeof obj.url === 'string' &&
    obj.url.startsWith('https://')
  );
}

/**
 * Self-hosted OTA updater for Capacitor 6 + @capgo/capacitor-updater.
 *
 * Uses a GET request to raw.githubusercontent.com (instead of native POST)
 * because GitHub Raw rejects POST requests.
 */
export function useAutoUpdater(onNotify?: (message: string, tone?: 'ok' | 'warn') => void): AutoUpdaterState {
  const [status, setStatus] = useState<UpdaterStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [pendingVersion, setPendingVersion] = useState<string | null>(null);

  const restartApp = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await CapacitorUpdater.reload();
    } catch {
      onNotify?.('No se pudo reiniciar automáticamente. Cerrá y abrí la app.', 'warn');
    }
  }, [onNotify]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;
    let downloadHandle: PluginListenerHandle | null = null;
    let completeHandle: PluginListenerHandle | null = null;

    // 1. CRITICAL: Mark current bundle as healthy immediately to avoid rollback.
    void CapacitorUpdater.notifyAppReady();

    const setup = async () => {
      try {
        downloadHandle = await CapacitorUpdater.addListener(
          'download',
          (event: DownloadEvent) => {
            if (cancelled) return;
            setStatus('downloading');
            setProgress(Math.max(0, Math.min(100, Math.round(event.percent))));
          },
        );

        completeHandle = await CapacitorUpdater.addListener(
          'downloadComplete',
          (event) => {
            if (cancelled) return;
            setStatus('ready');
            setProgress(100);
            setPendingVersion(event.bundle.version);
            onNotify?.('Nueva versión lista', 'ok');
          },
        );

        // 2. Determine currently active version (downloaded bundle version if valid, else package.json)
        let activeVersion = __APP_VERSION__;
        try {
          const current = await CapacitorUpdater.current();
          if (current.bundle.version && current.bundle.version !== 'builtin') {
            activeVersion = current.bundle.version;
          }
        } catch {
          // Keep __APP_VERSION__ fallback
        }

        // 3. Fetch self-hosted manifest via GET (GitHub Raw compatible)
        const response = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!response.ok) return;

        const data: unknown = await response.json();
        if (!isValidManifest(data)) return;
        if (data.autoUpdate === false) return;
        if (!isNewerVersion(data.version, activeVersion)) return;

        if (cancelled) return;
        setStatus('downloading');
        setProgress(0);

        // 4. Download & stage bundle for next restart
        const bundle = await CapacitorUpdater.download({
          url: data.url,
          version: data.version,
          checksum: typeof data.checksum === 'string' && data.checksum.trim()
            ? data.checksum.trim()
            : undefined,
        });

        await CapacitorUpdater.next({ id: bundle.id });

        if (!cancelled) {
          setStatus('ready');
          setProgress(100);
          setPendingVersion(data.version);
          onNotify?.('Nueva versión lista', 'ok');
        }
      } catch {
        // Offline or manifest unavailable: stay silent and keep current bundle usable
        if (!cancelled) {
          setStatus('idle');
        }
      }
    };

    void setup();

    return () => {
      cancelled = true;
      void downloadHandle?.remove();
      void completeHandle?.remove();
    };
  }, [onNotify]);

  return { status, progress, pendingVersion, restartApp };
}
