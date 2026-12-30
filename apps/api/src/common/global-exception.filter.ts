import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '@dxr/shared';

interface HttpErrorLike extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const safePath = request.originalUrl.split('?')[0] ?? request.originalUrl;

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = 'Internal Server Error';
    let message = 'An unexpected error occurred.';
    let details: Array<{ field: string; message: string }> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
        error = HttpStatus[statusCode] ?? 'Error';
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const body = exceptionResponse as Record<string, unknown>;
        error = typeof body.error === 'string' ? body.error : (HttpStatus[statusCode] ?? 'Error');
        if (Array.isArray(body.message)) {
          message = body.message.join('; ');
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
        if (Array.isArray(body.details)) {
          details = body.details as Array<{ field: string; message: string }>;
        }
        if (body.duplicateAsset && typeof body.duplicateAsset === 'object') {
          const payloadWithDup = {
            statusCode,
            error,
            message,
            ...(details ? { details } : {}),
            duplicateAsset: body.duplicateAsset,
            timestamp: new Date().toISOString(),
            path: safePath,
          };
          response.status(statusCode).json(payloadWithDup);
          return;
        }
      }
    } else if (exception instanceof Error) {
      const httpLike = exception as HttpErrorLike;
      if (httpLike.type === 'entity.parse.failed' || httpLike.status === 400) {
        statusCode = HttpStatus.BAD_REQUEST;
        error = 'Bad Request';
        message = 'Malformed JSON request body.';
      } else if (httpLike.type === 'entity.too.large' || httpLike.status === 413) {
        statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
        error = 'Payload Too Large';
        message = 'Request payload exceeds the maximum allowed size.';
      } else {
        this.logger.error(
          `Unhandled exception on ${request.method} ${safePath}: ${exception.message}`,
          exception.stack,
        );
      }
    } else {
      this.logger.error(`Non-error exception on ${request.method} ${safePath}`);
    }

    const payload: ApiErrorResponse = {
      statusCode,
      error,
      message,
      ...(details ? { details } : {}),
      timestamp: new Date().toISOString(),
      path: safePath,
    };

    response.status(statusCode).json(payload);
  }
}
