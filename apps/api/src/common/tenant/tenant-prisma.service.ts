import { Injectable } from '@nestjs/common';
import { withTenant, type TenantClient } from '@velto/database';
import { TenantContext } from './tenant-context';

@Injectable()
export class TenantPrismaService {
  /** Runs `fn` inside a tenant-scoped RLS transaction and exposes it via TenantContext for the duration. */
  async run<T>(companyId: string, fn: (tx: TenantClient) => Promise<T>): Promise<T> {
    return withTenant(companyId, (tx) => TenantContext.run({ companyId, tx }, () => fn(tx)));
  }

  /** The current request's tenant-scoped client. Throws outside of `run()` — see TenantContext. */
  get client(): TenantClient {
    return TenantContext.client;
  }

  get companyId(): string {
    return TenantContext.companyId;
  }
}
