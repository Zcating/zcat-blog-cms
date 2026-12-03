import Bowser from 'bowser';

export interface BrowserInfo {
  browser: string;
  os: string;
  device: string;
}

const BROWSER_NAMES: Record<string, string> = {
  'Microsoft Edge': 'Edge',
};

const DEVICE_NAMES: Record<string, string> = {
  desktop: 'Desktop',
  mobile: 'Mobile',
  tablet: 'Tablet',
};

export function parseBrowserInfo(userAgent: string): BrowserInfo {
  if (!userAgent) {
    return { browser: 'Unknown', os: '', device: 'Desktop' };
  }

  const { browser, os, platform } = Bowser.parse(userAgent);
  const rawName = browser.name ?? '';
  const browserName = BROWSER_NAMES[rawName] ?? (rawName || 'Unknown');
  const osName = os.name ?? '';
  const isIPad =
    osName === 'iOS' &&
    (platform.model === 'iPad' || userAgent.includes('iPad'));

  return {
    browser:
      rawName && browser.version
        ? `${browserName} ${browser.version}`
        : browserName,
    os: isIPad ? 'iPadOS' : osName,
    device: DEVICE_NAMES[platform.type ?? ''] ?? 'Desktop',
  };
}
