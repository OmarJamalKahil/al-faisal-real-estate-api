import { AdminsModule } from './admins/admins.module';
import { OfficesModule } from './offices/offices.module';
import { AreasModule } from './areas/areas.module';
import { PropertiesModule } from './properties/properties.module';
import { PropertyImagesModule } from './property-images/property-images.module';
import { PropertyDailyViewsModule } from './property-daily-views/property-daily-views.module';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { PgExceptions } from './pg-exceptions';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    AdminsModule,
    OfficesModule,
    AreasModule,
    PropertiesModule,
    PropertyImagesModule,
    PropertyDailyViewsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: PgExceptions }],
})
export class AppModule {}
