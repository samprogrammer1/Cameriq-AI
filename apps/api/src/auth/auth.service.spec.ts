import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { findFirst: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
      verifyAsync: jest.fn(),
    };
    configService = {
      get: jest.fn((_k: string, def: string) => def),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  it('rejects login with invalid password', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 4);
    prisma.user.findFirst.mockResolvedValue({
      id: 'u1',
      email: 'jane@acme.com',
      fullName: 'Jane',
      passwordHash: hash,
      status: 'ACTIVE',
      organizationId: 'org-1',
      organization: { name: 'Acme' },
      userRoles: [],
    });

    await expect(
      service.login({ email: 'jane@acme.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('issues tokens on valid login and updates lastLoginAt', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 4);
    prisma.user.findFirst.mockResolvedValue({
      id: 'u1',
      email: 'jane@acme.com',
      fullName: 'Jane',
      passwordHash: hash,
      status: 'ACTIVE',
      organizationId: 'org-1',
      organization: { name: 'Acme' },
      userRoles: [{ expiresAt: null, role: { slug: 'org_owner' } }],
    });

    const result = await service.login({ email: 'jane@acme.com', password: 'CorrectPass123!' });

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.user.roles).toEqual(['org_owner']);
    expect(prisma.user.update).toHaveBeenCalledTimes(2);
  });
});
