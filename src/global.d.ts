import { LeagueFriendlyBridge } from './shared/types';

declare global {
  interface Window {
    leagueFriendly: LeagueFriendlyBridge;
  }
}

export {};
