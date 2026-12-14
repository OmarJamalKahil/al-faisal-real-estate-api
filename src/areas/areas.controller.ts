import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { RequireRole } from '../admins/admin.guard';
import { Contract, idPipe, schemas } from '../common/contracts';
import { AreasService } from './areas.service';
@Controller('areas')
export class AreasController {
  constructor(private readonly service: AreasService) {}
  @Get() list() {
    return this.service.list();
  }
  @Post()
  @RequireRole('platform')
  add(@Body(new Contract(schemas.Area)) body: { name: string }) {
    return this.service.add(body);
  }
  @Patch(':id')
  @RequireRole('platform')
  rename(
    @Param('id', idPipe) id: string,
    @Body(new Contract(schemas.Area)) body: { name: string },
  ) {
    return this.service.rename(id, body);
  }
  @Delete(':id')
  @RequireRole('platform')
  @HttpCode(204)
  async remove(@Param('id', idPipe) id: string) {
    return this.service.remove(id);
  }
}
