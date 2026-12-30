import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

export interface StreamTokenResponse {
  token: string;
  expiresInSec: number;
  hlsUrl: string;
  webrtcUrl: string;
}

@Injectable()
export class MediaMtxService {
  private readonly logger = new Logger(MediaMtxService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  async ensurePathRegistered(streamPath: string, sourceRtspUrl: string): Promise<void> {
    const apiBase = this.configService.get<string>('MEDIAMTX_API_URL', 'http://localhost:9997');
    const rtspBase = this.configService.get<string>('MEDIAMTX_RTSP_URL', 'rtsp://localhost:8554').replace(/\/+$/, '');
    const transcodeOnDemand = this.configService.get<string>('MEDIAMTX_TRANSCODE_H264', 'true') !== 'false';
    const body = JSON.stringify(
      transcodeOnDemand
        ? {
            source: 'publisher',
            runOnDemand: `ffmpeg -hide_banner -loglevel error -rtsp_transport tcp -i "${sourceRtspUrl}" -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -g 25 -an -f rtsp -rtsp_transport tcp ${rtspBase}/${streamPath}`,
            runOnDemandRestart: true,
            runOnDemandStartTimeout: '15s',
            runOnDemandCloseAfter: '15s',
          }
        : {
            source: sourceRtspUrl,
            sourceOnDemand: true,
            rtspTransport: 'tcp',
          },
    );
    try {
      const addRes = await fetch(`${apiBase}/v3/config/paths/add/${streamPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(2000),
      });
      if (!addRes.ok) {
        await fetch(`${apiBase}/v3/config/paths/patch/${streamPath}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: AbortSignal.timeout(2000),
        });
      }
    } catch {
      this.logger.debug(`MediaMTX path registration skipped for ${streamPath}`);
    }
  }

  resolveStreamPath(cameraId: string, organizationId: string, rtspUrl?: string): {
    streamPath: string;
    isDirectMediaMtxPath: boolean;
  } {
    if (rtspUrl) {
      try {
        const parsed = new URL(rtspUrl);
        const port = parsed.port || '554';
        if (
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
          port === '8554' &&
          parsed.pathname.length > 1
        ) {
          return {
            streamPath: parsed.pathname.replace(/^\/+/, ''),
            isDirectMediaMtxPath: true,
          };
        }
      } catch {
        // Fallback to org/camera path
      }
    }

    return {
      streamPath: `org_${organizationId}/cam_${cameraId}`,
      isDirectMediaMtxPath: false,
    };
  }

  async issueStreamToken(
    cameraId: string,
    organizationId: string,
    userId: string,
    rtspUrl?: string,
  ): Promise<StreamTokenResponse> {
    const expiresInSec = 300;
    const token = await this.jwtService.signAsync(
      {
        sub: userId,
        organizationId,
        cameraId,
        scope: 'stream:read',
      },
      {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
        expiresIn: expiresInSec,
      },
    );

    const { streamPath, isDirectMediaMtxPath } = this.resolveStreamPath(
      cameraId,
      organizationId,
      rtspUrl,
    );

    if (!isDirectMediaMtxPath && rtspUrl) {
      await this.ensurePathRegistered(streamPath, rtspUrl);
    }

    const hlsBase = this.configService.get<string>('MEDIAMTX_HLS_URL', 'http://localhost:8888');
    const webrtcBase = this.configService.get<string>('MEDIAMTX_WEBRTC_URL', 'http://localhost:8889');

    return {
      token,
      expiresInSec,
      hlsUrl: `${hlsBase}/${streamPath}/index.m3u8?token=${encodeURIComponent(token)}`,
      webrtcUrl: `${webrtcBase}/${streamPath}/whep?token=${encodeURIComponent(token)}`,
    };
  }
}
