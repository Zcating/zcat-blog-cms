import FingerprintJS from '@fingerprintjs/fingerprintjs';
import CryptoJSW from '@originjs/crypto-js-wasm';
import { parseBrowserInfo } from './browser-info';
import type { BrowserInfo } from './browser-info';

const VISIT_RECORD_ENDPOINT = '/api/blog/visitor';

let md5Loaded = false;

type FingerprintAgent = Awaited<ReturnType<typeof FingerprintJS.load>>;

let fingerprintAgentPromise: Promise<FingerprintAgent> | null = null;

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
    if (!fingerprintAgentPromise) {
      fingerprintAgentPromise = FingerprintJS.load({
        monitoring: false,
      }).catch((error: unknown) => {
        fingerprintAgentPromise = null;
        throw error;
      });
    }

    const agent = await fingerprintAgentPromise;
    const result = await agent.get();
    return result.visitorId;
  }

  export function getBrowserInfo(): BrowserInfo {
    return parseBrowserInfo(navigator.userAgent);
  }
}
