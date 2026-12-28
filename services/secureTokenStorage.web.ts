import type { TokenStorageAdapter } from './authController.ts';

let currentToken: string | null = null;

export const secureTokenStorage: TokenStorageAdapter = {
  async getAuthToken() { return currentToken; },
  async setAuthToken(token) { currentToken = token; },
  async clearAuthSession() { currentToken = null; },
};
