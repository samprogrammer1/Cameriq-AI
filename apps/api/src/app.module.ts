import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModelsModule } from './ai-models/ai-models.module';
import { AssistantModule } from './assistant/assistant.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { CamerasModule } from './cameras/cameras.module';
import { DeveloperModule } from './developer/developer.module';
import { EventsModule } from './events/events.module';
import { FireguardModule } from './fireguard/fireguard.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { PrismaModule } from './prisma/prisma.module';
import { RbacModule } from './rbac/rbac.module';
import { SuperAdminModule } from './super-admin/super-admin.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    RbacModule,
    HealthModule,
    AuthModule,
    OrganizationsModule,
    CamerasModule,
    AiModelsModule,
    NotificationsModule,
    EventsModule,
    VehiclesModule,
    AssistantModule,
    DeveloperModule,
    BillingModule,
    SuperAdminModule,
    FireguardModule,
  ],
})
export class AppModule {}
