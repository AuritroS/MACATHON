import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export type ConnectivityTier = 'direct' | 'offline' | 'degraded';

type Listener = (tier: ConnectivityTier) => void;

let currentTier: ConnectivityTier = 'offline';
let simulatedTier: ConnectivityTier | null = null;
const listeners = new Set<Listener>();
let pollInterval: ReturnType<typeof setInterval> | null = null;

function resolveTier(state: NetInfoState): ConnectivityTier {
  if (!state.isConnected) return 'offline';
  if (state.isInternetReachable === false) return 'degraded';
  return 'direct';
}

async function checkConnectivity() {
  const state = await NetInfo.fetch();
  const newTier = simulatedTier ?? resolveTier(state);
  if (newTier !== currentTier) {
    currentTier = newTier;
    listeners.forEach(fn => fn(newTier));
  }
}

export function start() {
  if (pollInterval) return;
  checkConnectivity();
  pollInterval = setInterval(checkConnectivity, 5000);
}

export function stop() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

export function getCurrentTier(): ConnectivityTier {
  return currentTier;
}

export function getSimulatedTier(): ConnectivityTier | null {
  return simulatedTier;
}

export function setSimulatedTier(tier: ConnectivityTier | null): void {
  simulatedTier = tier;
  void checkConnectivity();
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
