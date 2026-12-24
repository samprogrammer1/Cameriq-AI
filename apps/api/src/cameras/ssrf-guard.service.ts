import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as dns from 'dns';
import * as net from 'net';

const ALLOWED_PROTOCOLS = new Set(['rtsp:', 'rtsps:', 'http:', 'https:']);

@Injectable()
export class SsrfGuardService {
  constructor(private readonly configService: ConfigService) {}

  async validateCameraUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new BadRequestException('Invalid camera URL format');
    }

    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      throw new BadRequestException(`Unsupported protocol '${parsed.protocol}'. Allowed: rtsp, rtsps, http, https`);
    }

    if (!parsed.hostname) {
      throw new BadRequestException('Camera URL must include a valid hostname or IP');
    }

    const deploymentMode = this.configService.get<string>('DEPLOYMENT_MODE', 'SELF_HOSTED');
    const allowPrivateLan = deploymentMode !== 'CLOUD';
    const isRtsp = parsed.protocol === 'rtsp:' || parsed.protocol === 'rtsps:';

    const addresses = await this.resolveHostIps(parsed.hostname);
    for (const ip of addresses) {
      if (this.isAlwaysBlockedIp(ip)) {
        throw new BadRequestException(`Blocked restricted address: ${ip}`);
      }
      if (this.isLoopbackIp(ip) && !(allowPrivateLan && isRtsp)) {
        throw new BadRequestException(`Blocked restricted address: ${ip}`);
      }
      if (!allowPrivateLan && this.isPrivateLanIp(ip)) {
        throw new BadRequestException(
          'Private LAN camera IPs are blocked in CLOUD mode; use an Edge Gateway or SELF_HOSTED mode.',
        );
      }
    }

    return parsed;
  }

  private async resolveHostIps(hostname: string): Promise<string[]> {
    const cleanHost = hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(cleanHost)) {
      return [cleanHost];
    }

    try {
      const results = await dns.promises.lookup(cleanHost, { all: true });
      if (!results.length) {
        throw new BadRequestException(`Could not resolve hostname: ${hostname}`);
      }
      return results.map((r) => r.address);
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`DNS resolution failed for hostname: ${hostname}`);
    }
  }

  private isAlwaysBlockedIp(ip: string): boolean {
    if (ip === '0.0.0.0' || ip === '::') return true;
    if (ip.startsWith('169.254.')) return true; // Link-local / Cloud metadata (169.254.169.254)
    if (ip.toLowerCase().startsWith('fe80:')) return true; // IPv6 link-local
    return false;
  }

  private isLoopbackIp(ip: string): boolean {
    return ip === '::1' || ip.startsWith('127.');
  }

  private isPrivateLanIp(ip: string): boolean {
    if (ip.startsWith('10.')) return true;
    if (ip.startsWith('192.168.')) return true;
    const parts = ip.split('.');
    if (parts.length === 4 && parts[0] === '172') {
      const second = Number(parts[1]);
      if (second >= 16 && second <= 31) return true;
    }
    const lower = ip.toLowerCase();
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // IPv6 ULA
    return false;
  }
}
