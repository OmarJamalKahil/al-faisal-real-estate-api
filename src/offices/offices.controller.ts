import {
  Header,
  Post,
  Body,
  Controller,
  Get,
  Param,
  Patch,
} from '@nestjs/common';
import { RequireRole } from '../admins/admin.guard';
import type { Admin } from '../admins/admins.service';
import { Actor } from '../admins/actor.decorator';
import { Contract, idPipe, schemas } from '../common/contracts';
import { OfficesService } from './offices.service';
@Controller('offices')
export class OfficesController {
  constructor(private readonly service: OfficesService) {}
  @Post()
  @RequireRole('platform')
  @Header('Cache-Control', 'no-store')
  create(
    @Body(new Contract(schemas.NewOffice))
    body: {
      name: string;
      whatsapp_number: string;
    },
  ) {
    return this.service.provision(body.name, body.whatsapp_number);
  }
  @Get() list() {
    return this.service.list();
  }
  @Get(':id') get(@Param('id', idPipe) id: string) {
    return this.service.get(id);
  }
  @Patch('me')
  @RequireRole('office')
  update(
    @Actor() admin: Admin,
    @Body(new Contract(schemas.Office)) body: Record<string, unknown>,
  ) {
    return this.service.update(admin, body);
  }
}
