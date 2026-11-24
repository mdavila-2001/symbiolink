import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { AnalyticsDomainException } from '../../domain/exceptions/analytics-domain.exception.js';
import {
  ERROR_URI_BASE,
  INTERNAL_ERROR_DETAIL,
  PROBLEM_CONTENT_TYPE,
  type AnalyticsProblemErrorCode,
  type ProblemDetailsPayload,
} from './problem-code.model.js';

interface HttpResponseLike {
  status(code: number): HttpResponseLike;
  type(contentType: string): HttpResponseLike;
  json(payload: ProblemDetailsPayload): void;
}

interface HttpRequestLike {
  readonly originalUrl?: string;
  readonly url?: string;
  readonly headers?: Readonly<
    Record<string, string | readonly string[] | undefined>
  >;
}

interface ProblemMeta {
  readonly title: string;
  readonly code: AnalyticsProblemErrorCode;
  readonly typeSlug: string;
}

interface ProblemSpec {
  readonly status: number;
  readonly type: string;
  readonly title: string;
  readonly detail: string;
  readonly code: string;
}

interface StructuredProblemResponse {
  readonly type?: unknown;
  readonly title?: unknown;
  readonly detail?: unknown;
  readonly code?: unknown;
  readonly message?: unknown;
}

const DEFAULT_BAD_REQUEST_META: ProblemMeta = {
  title: 'Bad Request',
  code: 'ERR_BAD_REQUEST_400',
  typeSlug: 'bad-request',
};

const INTERNAL_META: ProblemMeta = {
  title: 'Internal Server Error',
  code: 'ERR_INTERNAL_500',
  typeSlug: 'internal-error',
};

const STATUS_META_BY_CODE: Readonly<Record<number, ProblemMeta>> = {
  [HttpStatus.UNAUTHORIZED]: {
    title: 'Unauthorized',
    code: 'ERR_UNAUTHENTICATED_401',
    typeSlug: 'unauthenticated',
  },
  [HttpStatus.FORBIDDEN]: {
    title: 'Forbidden',
    code: 'ERR_FORBIDDEN_403',
    typeSlug: 'forbidden',
  },
  [HttpStatus.NOT_FOUND]: {
    title: 'Not Found',
    code: 'ERR_NOT_FOUND_404',
    typeSlug: 'not-found',
  },
  [HttpStatus.UNPROCESSABLE_ENTITY]: {
    title: 'Unprocessable Entity',
    code: 'ERR_VALIDATION_422',
    typeSlug: 'validation-error',
  },
  [HttpStatus.INTERNAL_SERVER_ERROR]: INTERNAL_META,
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  public catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<HttpResponseLike>();
    const request = http.getRequest<HttpRequestLike>();
    const instance = request.originalUrl ?? request.url ?? '/';
    const traceId = this.extractTraceId(request.headers);
    const spec = this.resolveSpec(exception);

    response
      .status(spec.status)
      .type(PROBLEM_CONTENT_TYPE)
      .json({
        ...spec,
        instance,
        timestamp: new Date().toISOString(),
        ...(traceId ? { traceId } : {}),
      });
  }

  private extractTraceId(
    headers?: Readonly<Record<string, string | readonly string[] | undefined>>,
  ): string | undefined {
    const raw = headers?.['x-correlation-id'];
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private resolveSpec(exception: unknown): ProblemSpec {
    if (exception instanceof AnalyticsDomainException) {
      return {
        status: exception.statusCode,
        type: `${ERROR_URI_BASE}/${exception.typeSlug}`,
        title: exception.title,
        detail: exception.message,
        code: exception.code,
      };
    }
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    return this.buildInternalSpec();
  }

  private fromHttpException(exception: HttpException): ProblemSpec {
    const status = exception.getStatus();
    const fallbackMeta = STATUS_META_BY_CODE[status] ?? DEFAULT_BAD_REQUEST_META;
    const raw = exception.getResponse();
    const structured = this.asStructured(raw);
    const detail =
      status >= HttpStatus.INTERNAL_SERVER_ERROR
        ? INTERNAL_ERROR_DETAIL
        : this.extractDetail(raw, structured, exception.message);

    return {
      status,
      type:
        this.pickString(structured?.type) ??
        `${ERROR_URI_BASE}/${fallbackMeta.typeSlug}`,
      title: this.pickString(structured?.title) ?? fallbackMeta.title,
      detail,
      code: this.pickString(structured?.code) ?? fallbackMeta.code,
    };
  }

  private asStructured(raw: unknown): StructuredProblemResponse | undefined {
    if (typeof raw === 'object' && raw !== null) {
      return raw as StructuredProblemResponse;
    }
    return undefined;
  }

  private extractDetail(
    raw: unknown,
    structured: StructuredProblemResponse | undefined,
    fallback: string,
  ): string {
    if (typeof raw === 'string') {
      return raw;
    }
    const explicitDetail = this.pickString(structured?.detail);
    if (explicitDetail) {
      return explicitDetail;
    }
    if (Array.isArray(structured?.message)) {
      return structured.message.map(String).join('; ');
    }
    return this.pickString(structured?.message) ?? fallback;
  }

  private pickString(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim().length > 0
      ? value
      : undefined;
  }

  private buildInternalSpec(): ProblemSpec {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      type: `${ERROR_URI_BASE}/${INTERNAL_META.typeSlug}`,
      title: INTERNAL_META.title,
      detail: INTERNAL_ERROR_DETAIL,
      code: INTERNAL_META.code,
    };
  }
}
