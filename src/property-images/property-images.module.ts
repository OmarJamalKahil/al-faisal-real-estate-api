import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { CatalogDbModule } from '../common/db';
import { PropertyImagesService } from './property-images.service';
import { ImagesController } from './property-images.controller';
import { ImageStorage } from './image-storage.service';
@Module({
  imports: [CatalogDbModule, AdminsModule],
  providers: [PropertyImagesService, ImageStorage],
  controllers: [ImagesController],
})
export class PropertyImagesModule {}
