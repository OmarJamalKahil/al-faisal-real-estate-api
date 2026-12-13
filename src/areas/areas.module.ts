import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { CatalogDbModule } from '../common/db';
import { AreasService } from './areas.service';
import { AreasController } from './areas.controller';
@Module({
  imports: [CatalogDbModule, AdminsModule],
  providers: [AreasService],
  controllers: [AreasController],
})
export class AreasModule {}
