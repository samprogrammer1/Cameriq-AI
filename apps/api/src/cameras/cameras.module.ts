import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { OnvifDiscoveryAdapter, RtspConnectorAdapter } from './camera-connector.adapter';
import { CamerasController } from './cameras.controller';
import { CamerasService } from './cameras.service';
import { CredentialCryptoService } from './credential-crypto.service';
import { MediaMtxService } from './mediamtx.service';
import { SsrfGuardService } from './ssrf-guard.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [CamerasController],
  providers: [
    CamerasService,
    CredentialCryptoService,
    SsrfGuardService,
    RtspConnectorAdapter,
    OnvifDiscoveryAdapter,
    MediaMtxService,
  ],
  exports: [CamerasService, CredentialCryptoService, SsrfGuardService],
})
export class CamerasModule {}
