import { Global, Module } from '@nestjs/common';
import { PermissionEvaluatorService } from './permission-evaluator.service';
import { PermissionsGuard } from './permissions.guard';

@Global()
@Module({
  providers: [PermissionEvaluatorService, PermissionsGuard],
  exports: [PermissionEvaluatorService, PermissionsGuard],
})
export class RbacModule {}
