import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { CatalogDbModule } from '../common/db';
import { PropertyDailyViewsService } from './property-daily-views.service';
import { ViewsController } from './property-daily-views.controller';
@Module({
  imports: [CatalogDbModule, AdminsModule],
  providers: [PropertyDailyViewsService],
  controllers: [ViewsController],
})
export class PropertyDailyViewsModule {}
