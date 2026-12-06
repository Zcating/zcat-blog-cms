import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock GSAP animation library used by FoldAnimation
vi.mock('gsap', () => ({
  gsap: {
    to: vi.fn(),
    from: vi.fn(),
    fromTo: vi.fn(),
    set: vi.fn(),
    registerPlugin: vi.fn(),
  },
  default: {},
}));

vi.mock('gsap/MotionPathPlugin', () => ({
  MotionPathPlugin: {},
}));

vi.mock('@gsap/react', () => ({
  useGSAP: ({ scope }: { scope?: React.RefObject<HTMLElement> }) => {
    // Intentionally empty — animation logic is not exercised in unit tests.
  },
}));

// window.matchMedia polyfill for hooks that depend on viewport size
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
