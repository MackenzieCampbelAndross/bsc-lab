import type { MarketParams, PresetKey, StrategyLeg } from '../engine/strategies';

export interface PersistedWorkbenchState {
  market: MarketParams;
  legs: StrategyLeg[];
  activePreset: PresetKey | 'custom';
}

const STORAGE_KEY = 'options_greeks_lab_v1';

export function encodeStateToHash(state: PersistedWorkbenchState): string {
  try {
    const json = JSON.stringify(state);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    return `#s=${encoded}`;
  } catch {
    return '';
  }
}

export function decodeStateFromHash(hash: string): PersistedWorkbenchState | null {
  try {
    if (!hash || !hash.startsWith('#s=')) return null;
    const raw = hash.slice(3);
    const json = decodeURIComponent(escape(atob(raw)));
    const parsed = JSON.parse(json) as PersistedWorkbenchState;
    if (
      parsed &&
      typeof parsed.market?.spot === 'number' &&
      Array.isArray(parsed.legs)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadPersistedState(): PersistedWorkbenchState | null {
  const fromHash = decodeStateFromHash(window.location.hash);
  if (fromHash) return fromHash;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkbenchState;
    if (
      parsed &&
      typeof parsed.market?.spot === 'number' &&
      Array.isArray(parsed.legs)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedWorkbenchState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const nextHash = encodeStateToHash(state);
    if (nextHash && window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
