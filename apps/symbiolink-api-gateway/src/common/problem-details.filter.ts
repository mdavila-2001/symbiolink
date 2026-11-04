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

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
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
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const title = HttpStatus[status]
      ? this.humanize(HttpStatus[status])
      : 'Error';
    const detail =
      exception instanceof HttpException
        ? exception.message
        : UNEXPECTED_DETAIL;
    return { type: 'about:blank', title, status, detail, instance };
  }

  private humanize(statusName: string): string {
    return statusName
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
}
