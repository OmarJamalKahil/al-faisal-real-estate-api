import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { CatalogDbModule } from '../common/db';
import { PropertiesService } from './properties.service';
import { PropertiesController } from './properties.controller';
@Module({
  imports: [CatalogDbModule, AdminsModule],
  providers: [PropertiesService],
  controllers: [PropertiesController],
})
export class PropertiesModule {}
