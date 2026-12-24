import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SsrfGuardService } from './ssrf-guard.service';

describe('SsrfGuardService', () => {
  const makeGuard = (mode: string) =>
    new SsrfGuardService({
      get: jest.fn().mockReturnValue(mode),
    } as unknown as ConfigService);

  it('blocks unsupported protocols like file://', async () => {
    const guard = makeGuard('SELF_HOSTED');
    await expect(guard.validateCameraUrl('file:///etc/passwd')).rejects.toThrow(BadRequestException);
  });

  it('blocks cloud metadata IP 169.254.169.254 in all modes', async () => {
    const guard = makeGuard('SELF_HOSTED');
    await expect(guard.validateCameraUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('blocks HTTP loopback IP 127.0.0.1 in all modes', async () => {
    const guard = makeGuard('SELF_HOSTED');
    await expect(guard.validateCameraUrl('http://127.0.0.1:8080/api')).rejects.toThrow(BadRequestException);
  });

  it('allows local RTSP MediaMTX loopback in SELF_HOSTED mode but blocks in CLOUD mode', async () => {
    const selfHosted = makeGuard('SELF_HOSTED');
    const url = await selfHosted.validateCameraUrl('rtsp://127.0.0.1:8554/iphone1');
    expect(url.hostname).toBe('127.0.0.1');

    const cloud = makeGuard('CLOUD');
    await expect(cloud.validateCameraUrl('rtsp://127.0.0.1:8554/iphone1')).rejects.toThrow(BadRequestException);
  });

  it('blocks private LAN IPs in CLOUD mode', async () => {
    const guard = makeGuard('CLOUD');
    await expect(guard.validateCameraUrl('rtsp://192.168.1.50:554/stream1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('allows private LAN IPs in SELF_HOSTED mode for local CCTV/NVR', async () => {
    const guard = makeGuard('SELF_HOSTED');
    const url = await guard.validateCameraUrl('rtsp://192.168.1.50:554/stream1');
    expect(url.hostname).toBe('192.168.1.50');
  });
});
