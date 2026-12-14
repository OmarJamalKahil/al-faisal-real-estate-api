import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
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
    const role =
      Reflect.getMetadata('requiredRole', context.getHandler()) ??
      Reflect.getMetadata('requiredRole', context.getClass());
    if (role && role !== request.admin.role)
      throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
export function RequireRole(role: Admin['role']) {
  return applyDecorators(
    SetMetadata('requiredRole', role),
    UseGuards(AdminGuard),
  );
}
