import { AsyncLocalStorage } from 'node:async_hooks';
import type { TenantClient } from '@velto/database';

interface TenantStore {
  companyId: string;
  tx: TenantClient;
}

const als = new AsyncLocalStorage<TenantStore>();

/**
 * Request-scoped tenant context. Populated once per request by the auth
 * guard/interceptor (once it has resolved the authenticated user's
 * companyId from the JWT — see the upcoming auth module) via
 * `TenantPrismaService.run()`, and read from anywhere deeper in that same
 * request's call stack without threading `tx`/`companyId` through every
 * function signature.
 */
export const TenantContext = {
  run<T>(store: TenantStore, fn: () => T): T {
    return als.run(store, fn);
  },

  get current(): TenantStore {
    const store = als.getStore();
    if (!store) {
      throw new Error(
        'No tenant context is active. This code path must run inside TenantPrismaService.run(companyId, fn) — ' +
          'set by the auth guard once a request is authenticated, never called with a client-supplied companyId.',
      );
    }
    return store;
  },

  get companyId(): string {
    return TenantContext.current.companyId;
  },

  get client(): TenantClient {
    return TenantContext.current.tx;
  },
};
