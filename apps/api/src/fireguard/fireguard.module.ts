import { Module } from '@nestjs/common';
import { FireguardController } from './fireguard.controller';
import { FireguardService } from './fireguard.service';

@Module({
  controllers: [FireguardController],
  providers: [FireguardService],
  exports: [FireguardService],
})
export class FireguardModule {}
