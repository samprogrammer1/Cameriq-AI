import { Module } from '@nestjs/common';
import { CamerasModule } from '../cameras/cameras.module';
import { AiModelsController } from './ai-models.controller';
import { AiModelsService } from './ai-models.service';

@Module({
  imports: [CamerasModule],
  controllers: [AiModelsController],
  providers: [AiModelsService],
  exports: [AiModelsService],
})
export class AiModelsModule {}
