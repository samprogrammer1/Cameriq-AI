import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface EncryptedSecrets {
  encryptedRtspUrl: string;
  encryptedUsername: string | null;
  encryptedPassword: string | null;
  iv: string;
  authTag: string;
  keyVersion: number;
}

@Injectable()
export class CredentialCryptoService {
  private readonly key: Buffer;
  private readonly keyVersion = 1;

  constructor(private readonly configService: ConfigService) {
    const rawKey = this.configService.get<string>(
      'CAMERA_ENCRYPTION_KEY',
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    );
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      this.key = Buffer.from(rawKey, 'hex');
    } else {
      this.key = crypto.createHash('sha256').update(rawKey).digest();
    }
  }

  encrypt(rtspUrl: string, username?: string, password?: string): EncryptedSecrets {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);

    const payload = JSON.stringify({
      rtspUrl,
      username: username ?? null,
      password: password ?? null,
    });

    const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      encryptedRtspUrl: encrypted.toString('base64'),
      encryptedUsername: username ? 'bundled' : null,
      encryptedPassword: password ? 'bundled' : null,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      keyVersion: this.keyVersion,
    };
  }

  decrypt(secrets: Pick<EncryptedSecrets, 'encryptedRtspUrl' | 'iv' | 'authTag'>): {
    rtspUrl: string;
    username: string | null;
    password: string | null;
  } {
    const iv = Buffer.from(secrets.iv, 'base64');
    const authTag = Buffer.from(secrets.authTag, 'base64');
    const ciphertext = Buffer.from(secrets.encryptedRtspUrl, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as {
      rtspUrl: string;
      username: string | null;
      password: string | null;
    };
  }

  withAuth(rawUrl: string, username?: string | null, password?: string | null): string {
    if (!username) return rawUrl;
    try {
      const parsed = new URL(rawUrl);
      if (!parsed.username) {
        parsed.username = username;
        if (password) parsed.password = password;
      }
      return parsed.toString();
    } catch {
      return rawUrl;
    }
  }

  maskUrl(rawUrl: string): string {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.username || parsed.password) {
        parsed.username = '***';
        parsed.password = '***';
      }
      return parsed.toString();
    } catch {
      return 'rtsp://***';
    }
  }
}
