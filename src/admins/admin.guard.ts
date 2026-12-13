import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AdminsService } from './admins.service';
import type { Admin } from './admins.service';
type AdminRequest = Request & { admin: Admin };
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly admins: AdminsService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    request.admin = await this.admins.authenticate(
      request.headers.authorization,
    );
    return true;
  }
}
