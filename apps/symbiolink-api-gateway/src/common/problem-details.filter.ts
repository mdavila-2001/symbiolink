import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const PROBLEM_CONTENT_TYPE = 'application/problem+json';
const UNEXPECTED_DETAIL = 'Unexpected error';
const MIN_HTTP_ERROR_STATUS = 400;
const MAX_HTTP_ERROR_STATUS = 599;

interface StatusBearingError {
  readonly status?: unknown;
  readonly statusCode?: unknown;
}

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code?: string;
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const problem = this.toProblem(
      exception,
      http.getRequest<Request>().originalUrl,
    );
    http
      .getResponse<Response>()
      .status(problem.status)
      .type(PROBLEM_CONTENT_TYPE)
      .json(problem);
  }

  private toProblem(exception: unknown, instance: string): ProblemDetails {
    const status = this.resolveStatus(exception);
    const title = HttpStatus[status]
      ? this.humanize(HttpStatus[status])
      : 'Error';
    const detail = this.resolveDetail(exception, status);
    const code = this.resolveCode(exception);
    return {
      type: 'about:blank',
      title,
      status,
      detail,
      instance,
      ...(code === undefined ? {} : { code }),
    };
  }

  /** Optional stable machine code carried by the exception (`{ message, code }` response body). */
  private resolveCode(exception: unknown): string | undefined {
    if (!(exception instanceof HttpException)) return undefined;
    const body = exception.getResponse();
    if (typeof body !== 'object' || body === null) return undefined;
    const code = (body as { code?: unknown }).code;
    return typeof code === 'string' && code.length > 0 ? code : undefined;
  }

  private resolveStatus(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }
    if (typeof exception === 'object' && exception !== null) {
      const candidate = this.pickStatusNumber(exception as StatusBearingError);
      if (candidate !== undefined) {
        return candidate;
      }
    }
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private pickStatusNumber(err: StatusBearingError): number | undefined {
    const raw = typeof err.status === 'number' ? err.status : err.statusCode;
    if (
      typeof raw === 'number' &&
      Number.isInteger(raw) &&
      raw >= MIN_HTTP_ERROR_STATUS &&
      raw <= MAX_HTTP_ERROR_STATUS
    ) {
      return raw;
    }
    return undefined;
  }

  private resolveDetail(exception: unknown, status: number): string {
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      return UNEXPECTED_DETAIL;
    }
    if (exception instanceof Error && exception.message.length > 0) {
      return exception.message;
    }
    return UNEXPECTED_DETAIL;
  }

  private humanize(statusName: string): string {
    return statusName
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
}
