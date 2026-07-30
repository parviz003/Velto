import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { systemPrisma, type TenantClient } from '@velto/database';
import type { AccessTokenPayload } from '../../common/auth/auth.types';
import {
  AccountBlockedException,
  InvalidCredentialsException,
  SessionExpiredException,
} from '../../common/auth/auth-exceptions';
import { TenantPrismaService } from '../../common/tenant/tenant-prisma.service';
import type { LoginDto } from './dto/login.dto';
import type { RefreshTokenDto } from './dto/refresh-token.dto';
import type { LogoutDto } from './dto/logout.dto';
import type { TelegramAuthDto } from './dto/telegram-auth.dto';
import { LoginRateLimiterService } from './login-rate-limiter.service';
import { verifyTelegramInitData } from './telegram-init-data';

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  roles: string[];
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

interface MinimalUser {
  id: string;
  companyId: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function parseDurationMs(input: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(input);
  if (!match) {
    throw new Error(`Invalid duration string: "${input}" (expected e.g. "15m", "30d")`);
  }
  const multipliers = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
  return Number(match[1]) * multipliers[match[2] as keyof typeof multipliers];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly tenantPrisma: TenantPrismaService,
    private readonly rateLimiter: LoginRateLimiterService,
  ) {}

  /**
   * 15.2: "login'da companyId so'ralmaydi". Since User.phone is only unique
   * per-company (schema 6.2), the same phone could in theory belong to a
   * user in more than one tenant — resolved here by trying the password
   * against every candidate rather than asking the client to pick a tenant.
   */
  async login(dto: LoginDto, meta: RequestMeta): Promise<TokenPair> {
    await this.rateLimiter.assertNotBlocked(dto.phone);

    const candidates = await systemPrisma.user.findMany({ where: { phone: dto.phone, isActive: true } });

    let authenticated: (typeof candidates)[number] | undefined;
    for (const candidate of candidates) {
      if (candidate.passwordHash && (await argon2.verify(candidate.passwordHash, dto.password))) {
        authenticated = candidate;
        break;
      }
    }

    if (!authenticated) {
      await this.rateLimiter.recordFailure(dto.phone);
      throw new InvalidCredentialsException();
    }

    const company = await systemPrisma.company.findUnique({ where: { id: authenticated.companyId } });
    if (!company?.isActive) {
      throw new AccountBlockedException();
    }

    await this.rateLimiter.recordSuccess(dto.phone);

    return this.tenantPrisma.run(authenticated.companyId, (tx) =>
      this.issueTokensInTx(tx, authenticated, meta, undefined, 'auth.login'),
    );
  }

  async telegramLogin(dto: TelegramAuthDto, meta: RequestMeta): Promise<TokenPair> {
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN', '');
    if (!botToken) {
      throw new Error('TELEGRAM_BOT_TOKEN is not configured');
    }

    let telegramId: bigint;
    try {
      const tgUser = verifyTelegramInitData(dto.initData, botToken);
      telegramId = BigInt(tgUser.id);
    } catch {
      throw new InvalidCredentialsException();
    }

    const user = await systemPrisma.user.findUnique({ where: { telegramId } });
    if (!user?.isActive) {
      throw new InvalidCredentialsException();
    }

    const company = await systemPrisma.company.findUnique({ where: { id: user.companyId } });
    if (!company?.isActive) {
      throw new AccountBlockedException();
    }

    return this.tenantPrisma.run(user.companyId, (tx) =>
      this.issueTokensInTx(tx, user, meta, undefined, 'auth.login.telegram'),
    );
  }

  async refresh(dto: RefreshTokenDto, meta: RequestMeta): Promise<TokenPair> {
    const tokenHash = hashToken(dto.refreshToken);
    const existing = await systemPrisma.refreshToken.findFirst({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new SessionExpiredException();
    }

    if (existing.revokedAt) {
      // Reuse of an already-rotated token is a theft signal (15.2: "qayta
      // ishlatilsa butun oila bekor bo'ladi") — kill every token in the family.
      await this.tenantPrisma.run(existing.user.companyId, (tx) =>
        tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      );
      throw new SessionExpiredException();
    }

    if (existing.expiresAt < new Date()) {
      throw new SessionExpiredException();
    }
    if (!existing.user.isActive) {
      throw new AccountBlockedException();
    }

    return this.tenantPrisma.run(existing.user.companyId, async (tx) => {
      await tx.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
      return this.issueTokensInTx(tx, existing.user, meta, existing.familyId, 'auth.refresh');
    });
  }

  async logout(dto: LogoutDto): Promise<void> {
    const tokenHash = hashToken(dto.refreshToken);
    const existing = await systemPrisma.refreshToken.findFirst({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing || existing.revokedAt) {
      return; // idempotent — already logged out
    }

    await this.tenantPrisma.run(existing.user.companyId, (tx) =>
      tx.refreshToken.updateMany({
        where: dto.allDevices ? { userId: existing.userId, revokedAt: null } : { id: existing.id },
        data: { revokedAt: new Date() },
      }),
    );
  }

  private async issueTokensInTx(
    tx: TenantClient,
    user: MinimalUser,
    meta: RequestMeta,
    familyId: string = randomUUID(),
    auditAction: string,
  ): Promise<TokenPair> {
    const userRoles = await tx.userRole.findMany({ where: { userId: user.id }, include: { role: true } });
    const roles = userRoles.map((ur) => ur.role.code);

    const payload: AccessTokenPayload = { sub: user.id, companyId: user.companyId, roles };
    const accessToken = await this.jwtService.signAsync(payload);

    const refreshTokenValue = randomBytes(32).toString('hex');
    const refreshTtlMs = parseDurationMs(this.configService.get<string>('JWT_REFRESH_TTL', '30d'));

    await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshTokenValue),
        familyId,
        expiresAt: new Date(Date.now() + refreshTtlMs),
        userAgent: meta.userAgent,
        ip: meta.ip,
      },
    });

    await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    await tx.auditLog.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        action: auditAction,
        entity: 'User',
        entityId: user.id,
        ip: meta.ip,
      },
    });

    return {
      accessToken,
      refreshToken: refreshTokenValue,
      user: { id: user.id, firstName: user.firstName, lastName: user.lastName, roles },
    };
  }
}
