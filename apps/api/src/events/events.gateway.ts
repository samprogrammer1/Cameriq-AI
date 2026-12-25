import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';

@WebSocketGateway({ namespace: '/events', cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token =
      (client.handshake.auth?.token as string | undefined) ??
      client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
      });
      client.data.user = payload;
      await client.join(`org:${payload.organizationId}`);
    } catch {
      this.logger.warn(`Rejected unauthorized Socket.IO connection ${client.id}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: Socket): void {
    // Cleanup handled automatically by Socket.IO
  }

  async emitEventToAuthorizedClients(
    eventName: 'event.created' | 'event.updated' | 'live.detections',
    organizationId: string,
    cameraId: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    if (!this.server) return;
    const requiredAction =
      eventName === 'live.detections' ? PermissionAction.VIEW_LIVE : PermissionAction.VIEW_EVENTS;
    const sockets = await this.server.in(`org:${organizationId}`).fetchSockets();
    for (const sock of sockets) {
      const user = sock.data.user as JwtUserPayload | undefined;
      if (!user) continue;
      const allowed = await this.permissionEvaluator.hasPermission({
        userId: user.sub,
        organizationId,
        cameraId,
        action: requiredAction,
      });
      if (allowed) {
        sock.emit(eventName, payload);
      }
    }
  }
}
