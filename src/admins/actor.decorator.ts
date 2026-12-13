import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Admin } from '../admins/admins.service';
export const Actor = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Admin =>
    ctx.switchToHttp().getRequest().admin,
);
