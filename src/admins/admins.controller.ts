import { AdminGuard } from './admin.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminsService } from './admins.service';
import type { Admin } from './admins.service';
import { ChangePasswordDto, LoginDto, RenameAdminDto } from './admin.dto';

type AdminRequest = Request & { admin: Admin };

@Controller('admins')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.admins.login(dto.username, dto.password);
  }

  @Get('me')
  @UseGuards(AdminGuard)
  profile(@Req() req: AdminRequest) {
    return req.admin;
  }

  @Patch('me')
  @UseGuards(AdminGuard)
  rename(@Req() req: AdminRequest, @Body() dto: RenameAdminDto) {
    return this.admins.rename(req.admin.id, dto.username);
  }

  @Patch('me/password')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  changePassword(@Req() req: AdminRequest, @Body() dto: ChangePasswordDto) {
    return this.admins.changePassword(
      req.admin.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }
}
