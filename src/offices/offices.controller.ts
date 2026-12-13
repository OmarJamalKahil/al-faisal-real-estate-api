import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../admins/admin.guard';
import type { Admin } from '../admins/admins.service';
import { Actor } from '../admins/actor.decorator';
import { Contract, idPipe, schemas } from '../common/contracts';
import { OfficesService } from './offices.service';
@Controller('offices')
export class OfficesController {
  constructor(private readonly service: OfficesService) {}
  @Get() list() {
    return this.service.list();
  }
  @Get(':id') get(@Param('id', idPipe) id: string) {
    return this.service.get(id);
  }
  @Patch('me')
  @UseGuards(AdminGuard)
  update(
    @Actor() admin: Admin,
    @Body(new Contract(schemas.Office)) body: Record<string, unknown>,
  ) {
    return this.service.update(admin, body);
  }
}
