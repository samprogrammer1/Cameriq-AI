import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { RuleEvaluatorService } from './rule-evaluator.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, RuleEvaluatorService],
  exports: [NotificationsService, RuleEvaluatorService],
})
export class NotificationsModule {}
