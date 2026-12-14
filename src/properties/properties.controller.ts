import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequireRole } from '../admins/admin.guard';
import type { Admin } from '../admins/admins.service';
import { Actor } from '../admins/actor.decorator';
import { Contract, idPipe, schemas } from '../common/contracts';
import { PropertiesService } from './properties.service';
@Controller('properties')
export class PropertiesController {
  constructor(private readonly service: PropertiesService) {}
  @Get() list(
    @Query(new Contract(schemas.Filters)) filters: Record<string, string>,
  ) {
    return this.service.list(filters);
  }
  @Get('mine')
  @RequireRole('office')
  mine(
    @Actor() admin: Admin,
    @Query(new Contract(schemas.Filters)) filters: Record<string, string>,
  ) {
    return this.service.list({ ...filters, office_id: admin.office_id! });
  }
  @Get(':id') detail(@Param('id', idPipe) id: string) {
    return this.service.detail(id);
  }
  @Post()
  @RequireRole('office')
  create(
    @Actor() admin: Admin,
    @Body(new Contract(schemas.Property)) body: Record<string, unknown>,
  ) {
    return this.service.create(admin, body);
  }
  @Patch(':id')
  @RequireRole('office')
  update(
    @Param('id', idPipe) id: string,
    @Actor() admin: Admin,
    @Body(new Contract(schemas.PropertyPatch)) body: Record<string, unknown>,
  ) {
    return this.service.update(id, admin, body);
  }
  @Delete(':id')
  @RequireRole('office')
  @HttpCode(204)
  async remove(@Param('id', idPipe) id: string, @Actor() admin: Admin) {
    return this.service.remove(id, admin);
  }
}
