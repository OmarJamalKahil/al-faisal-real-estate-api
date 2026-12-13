import {
  ArgumentsHost,
  Catch,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

@Catch()
export class PgExceptions extends BaseExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const code = (error as { code?: string })?.code || '';
    if (
      /^(28...|08...|3D000|42P01|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|57P0[123])$/.test(
        code,
      ) ||
      (error instanceof Error &&
        error.message.startsWith(
          'SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string',
        ))
    )
      return super.catch(
        new ServiceUnavailableException(
          'Database unavailable. Check connection settings and migrations.',
        ),
        host,
      );
    return super.catch(error, host);
  }
}
