import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminGuard } from './admin.guard';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [AdminsService, AdminGuard],
  controllers: [AdminsController],
  exports: [AdminsService, AdminGuard],
})
export class AdminsModule {}
