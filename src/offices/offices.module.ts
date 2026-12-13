import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { CatalogDbModule } from '../common/db';
import { OfficesService } from './offices.service';
import { OfficesController } from './offices.controller';
@Module({
  imports: [CatalogDbModule, AdminsModule],
  providers: [OfficesService],
  controllers: [OfficesController],
})
export class OfficesModule {}
