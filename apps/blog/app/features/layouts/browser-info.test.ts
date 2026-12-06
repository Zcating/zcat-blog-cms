import { describe, expect, it } from 'vitest';
import { parseBrowserInfo } from './browser-info';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPAD_SAFARI =
  'Mozilla/5.0 (iPad; CPU OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET_CHROME =
  'Mozilla/5.0 (Linux; Android 12; SM-T500) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const OPERA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0';
const EDGE =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0';
const CHROME_MACOS =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FIREFOX_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0';
const SAFARI_MACOS =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15';

interface Case {
  name: string;
  userAgent: string;
  expected: ReturnType<typeof parseBrowserInfo>;
}

const cases: Case[] = [
  {
    name: 'iPhone Safari',
    userAgent: IPHONE_SAFARI,
    expected: { browser: 'Safari 17.0', os: 'iOS', device: 'Mobile' },
  },
  {
    name: 'iPad Safari',
    userAgent: IPAD_SAFARI,
    expected: { browser: 'Safari 13.0.3', os: 'iPadOS', device: 'Tablet' },
  },
  {
    name: 'Android phone Chrome',
    userAgent: ANDROID_CHROME,
    expected: {
      browser: 'Chrome 120.0.0.0',
      os: 'Android',
      device: 'Mobile',
    },
  },
  {
    name: 'Android tablet Chrome',
    userAgent: ANDROID_TABLET_CHROME,
    expected: {
      browser: 'Chrome 120.0.0.0',
      os: 'Android',
      device: 'Tablet',
    },
  },
  {
    name: 'Opera on Windows',
    userAgent: OPERA,
    expected: { browser: 'Opera 106.0.0.0', os: 'Windows', device: 'Desktop' },
  },
  {
    name: 'Edge on Windows',
    userAgent: EDGE,
    expected: { browser: 'Edge 120.0.0.0', os: 'Windows', device: 'Desktop' },
  },
  {
    name: 'Chrome on macOS',
    userAgent: CHROME_MACOS,
    expected: { browser: 'Chrome 120.0.0.0', os: 'macOS', device: 'Desktop' },
  },
  {
    name: 'Firefox on Windows',
    userAgent: FIREFOX_WINDOWS,
    expected: { browser: 'Firefox 121.0', os: 'Windows', device: 'Desktop' },
  },
  {
    name: 'Safari on macOS',
    userAgent: SAFARI_MACOS,
    expected: { browser: 'Safari 17.1', os: 'macOS', device: 'Desktop' },
  },
  {
    name: 'empty user agent',
    userAgent: '',
    expected: { browser: 'Unknown', os: '', device: 'Desktop' },
  },
  {
    name: 'unrecognized user agent',
    userAgent: 'something-weird',
    expected: { browser: 'Unknown', os: '', device: 'Desktop' },
  },
];

describe('parseBrowserInfo', () => {
  it.each(cases)('$name', ({ userAgent, expected }) => {
    expect(parseBrowserInfo(userAgent)).toEqual(expected);
  });
});
