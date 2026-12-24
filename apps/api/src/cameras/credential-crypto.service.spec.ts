import { ConfigService } from '@nestjs/config';
import { CredentialCryptoService } from './credential-crypto.service';

describe('CredentialCryptoService', () => {
  let service: CredentialCryptoService;

  beforeEach(() => {
    const config = {
      get: jest.fn().mockReturnValue('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
    } as unknown as ConfigService;
    service = new CredentialCryptoService(config);
  });

  it('encrypts and decrypts camera credentials symmetrically', () => {
    const encrypted = service.encrypt('rtsp://admin:secret@192.168.1.50:554/stream1', 'admin', 'secret');
    expect(encrypted.encryptedRtspUrl).not.toContain('secret');

    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toEqual({
      rtspUrl: 'rtsp://admin:secret@192.168.1.50:554/stream1',
      username: 'admin',
      password: 'secret',
    });
  });

  it('detects ciphertext tampering via GCM authTag', () => {
    const encrypted = service.encrypt('rtsp://192.168.1.50:554/stream1');
    const tampered = {
      ...encrypted,
      encryptedRtspUrl: Buffer.from('tampered').toString('base64'),
    };
    expect(() => service.decrypt(tampered)).toThrow();
  });

  it('masks embedded credentials in RTSP URLs', () => {
    const masked = service.maskUrl('rtsp://admin:SuperSecret@192.168.1.50:554/h264');
    expect(masked).not.toContain('SuperSecret');
    expect(masked).not.toContain('admin');
    expect(masked).toContain('192.168.1.50:554/h264');
  });
});
