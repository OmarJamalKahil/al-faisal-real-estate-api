import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../admins/admin.guard';
import type { Admin } from '../admins/admins.service';
import { Actor } from '../admins/actor.decorator';
import { Contract, idPipe, schemas } from '../common/contracts';
import { PropertyDailyViewsService } from './property-daily-views.service';
@Controller('properties/:id/views')
@UseGuards(AdminGuard)
export class ViewsController {
  constructor(private readonly service: PropertyDailyViewsService) {}
  @Get() async stats(
    @Param('id', idPipe) id: string,
    @Actor() admin: Admin,
    @Query(new Contract(schemas.DateRange))
    range: { from?: string; to?: string },
  ) {
    return this.service.stats(id, admin, range);
  }
}
