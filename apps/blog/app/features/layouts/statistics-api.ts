import CryptoJSW from '@originjs/crypto-js-wasm';
import { Thumbmark } from '@thumbmarkjs/thumbmarkjs';
import { parseBrowserInfo } from './browser-info';
import type { BrowserInfo } from './browser-info';

const VISIT_RECORD_ENDPOINT = '/api/blog/visitor';

const thumbmark = new Thumbmark({
  logging: false,
  collect_beacon: false,
  exclude: ['speech', 'system.useragent', 'system.browser'],
});

let deviceIdPromise: Promise<string> | null = null;

let md5Loaded = false;

export namespace StatisticsApi {
  export interface BlogVisitorDto {
    pagePath?: string;
    pageTitle?: string;
    referrer?: string;
    browser?: string;
    os?: string;
    device?: string;
    deviceId?: string;
  }

  export async function uploadVisitRecord(
    pagePath: string = '',
    pageTitle: string = '',
  ): Promise<void> {
    try {
      const browserInfo = getBrowserInfo();
      const deviceId = await generateDeviceId();

      const params = {
        pagePath: pagePath,
        pageTitle: pageTitle,
        referrer: document.referrer || '',
        browser: browserInfo.browser,
        os: browserInfo.os,
        device: browserInfo.device,
        deviceId: deviceId,
      } as Record<string, string>;

      const serializedParams = Object.keys(params)
        .sort((a, b) => (a > b ? 1 : -1))
        .map((item) => `${item}=${params[item]}`)
        .join('&');

      if (!md5Loaded) {
        await CryptoJSW.MD5.loadWasm();
        md5Loaded = true;
      }

      const response = await fetch(VISIT_RECORD_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Data-Hash': CryptoJSW.MD5(serializedParams).toString(),
        },
        body: JSON.stringify(params),
      });
      const result = (await response.json()) as {
        code: string;
        message: string;
      };

      if (result.code !== '0000') {
        throw new Error(result.message);
      }
    } catch (error) {
      console.warn('Failed to auto record visit:', error);
    }
  }

  export async function generateDeviceId(): Promise<string> {
    if (!deviceIdPromise) {
      deviceIdPromise = thumbmark
        .get()
        .then((result) => {
          if (!result.thumbmark) {
            const reason =
              result.error
                ?.map((error) => `${error.type}: ${error.message}`)
                .join('; ') || 'no error reported';
            throw new Error(
              `Thumbmark returned an empty device id (${reason})`,
            );
          }
          return result.thumbmark;
        })
        .catch((error: unknown) => {
          deviceIdPromise = null;
          throw error;
        });
    }
    return deviceIdPromise;
  }

  export function getBrowserInfo(): BrowserInfo {
    return parseBrowserInfo(navigator.userAgent);
  }
}
