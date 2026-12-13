import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../admins/admin.guard';
import { Contract, idPipe, schemas } from '../common/contracts';
import { AreasService } from './areas.service';
@Controller('areas')
export class AreasController {
  constructor(private readonly service: AreasService) {}
  @Get() list() {
    return this.service.list();
  }
  @Post()
  @UseGuards(AdminGuard)
  add(@Body(new Contract(schemas.Area)) body: { name: string }) {
    return this.service.add(body);
  }
  @Patch(':id')
  @UseGuards(AdminGuard)
  rename(
    @Param('id', idPipe) id: string,
    @Body(new Contract(schemas.Area)) body: { name: string },
  ) {
    return this.service.rename(id, body);
  }
  @Delete(':id')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  async remove(@Param('id', idPipe) id: string) {
    return this.service.remove(id);
  }
}
