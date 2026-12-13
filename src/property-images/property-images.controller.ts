import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminGuard } from '../admins/admin.guard';
import type { Admin } from '../admins/admins.service';
import { Actor } from '../admins/actor.decorator';
import { Contract, idPipe, schemas } from '../common/contracts';
import { PropertyImagesService } from './property-images.service';
@Controller('properties/:id/images')
export class ImagesController {
  constructor(private readonly service: PropertyImagesService) {}
  @Get() async list(@Param('id', idPipe) id: string) {
    return this.service.list(id);
  }
  @Post()
  @UseGuards(AdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Param('id', idPipe) id: string,
    @Actor() admin: Admin,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    return this.service.upload(id, admin, file);
  }
  @Patch(':imageId')
  @UseGuards(AdminGuard)
  order(
    @Param('id', idPipe) id: string,
    @Param('imageId', idPipe) imageId: string,
    @Actor() admin: Admin,
    @Body(new Contract(schemas.Order)) body: { sort_order: number },
  ) {
    return this.service.order(id, imageId, admin, body);
  }
  @Delete(':imageId')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  async remove(
    @Param('id', idPipe) id: string,
    @Param('imageId', idPipe) imageId: string,
    @Actor() admin: Admin,
  ) {
    return this.service.remove(id, imageId, admin);
  }
}
