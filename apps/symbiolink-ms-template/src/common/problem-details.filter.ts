import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import {
  TemplateDomainException,
  type TemplateDomainErrorCode,
} from '../domain/exceptions/template-domain.exception.js';
import {
  ERROR_URI_BASE,
  INTERNAL_ERROR_DETAIL,
  PROBLEM_CONTENT_TYPE,
  type ProblemDetailsPayload,
  type ProblemErrorCode,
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

interface ProblemSpec {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly code: ProblemErrorCode;
  readonly typeSlug: string;
}

const DOMAIN_STATUS_BY_CODE: Record<TemplateDomainErrorCode, number> = {
  ERR_TEMPLATE_NOT_FOUND_404: HttpStatus.NOT_FOUND,
  ERR_TEMPLATE_ALREADY_EXISTS_409: HttpStatus.CONFLICT,
  ERR_DEFAULT_TEMPLATE_DEACTIVATION_409: HttpStatus.CONFLICT,
  ERR_TEMPLATE_SLUG_INVALID_422: HttpStatus.UNPROCESSABLE_ENTITY,
  ERR_INVALID_HEX_COLOR_422: HttpStatus.UNPROCESSABLE_ENTITY,
  ERR_VALIDATION_422: HttpStatus.UNPROCESSABLE_ENTITY,
  ERR_INTERNAL_500: HttpStatus.INTERNAL_SERVER_ERROR,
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
        type: `${ERROR_URI_BASE}/${spec.typeSlug}`,
        title: spec.title,
        status: spec.status,
        detail: spec.detail,
        instance,
        code: spec.code,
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
    if (exception instanceof TemplateDomainException) {
      return this.fromDomainException(exception);
    }
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    return this.buildInternalSpec();
  }

  private fromDomainException(exception: TemplateDomainException): ProblemSpec {
    const status = DOMAIN_STATUS_BY_CODE[exception.code];
    const detail =
      status === HttpStatus.INTERNAL_SERVER_ERROR
        ? INTERNAL_ERROR_DETAIL
        : exception.message;
    return {
      status,
      title: exception.title,
      detail,
      code: exception.code,
      typeSlug: exception.typeSlug,
    };
  }

  private fromHttpException(exception: HttpException): ProblemSpec {
    const status = exception.getStatus();
    const detail = this.extractHttpMessage(exception);
    const meta = this.mapHttpStatusMeta(status);
    return { status, detail, ...meta };
  }

  private extractHttpMessage(exception: HttpException): string {
    const raw = exception.getResponse();
    if (typeof raw === 'string') {
      return raw;
    }
    if (typeof raw === 'object' && raw !== null && 'message' in raw) {
      const msg = (raw as { readonly message?: unknown }).message;
      if (Array.isArray(msg)) {
        return msg.map(String).join('; ');
      }
      if (typeof msg === 'string') {
        return msg;
      }
    }
    return exception.message;
  }

  private mapHttpStatusMeta(
    status: number,
  ): Pick<ProblemSpec, 'title' | 'code' | 'typeSlug'> {
    if (status === HttpStatus.UNAUTHORIZED) {
      return {
        title: 'Unauthorized',
        code: 'ERR_UNAUTHENTICATED_401',
        typeSlug: 'unauthenticated',
      };
    }
    if (status === HttpStatus.FORBIDDEN) {
      return {
        title: 'Forbidden',
        code: 'ERR_FORBIDDEN_403',
        typeSlug: 'forbidden',
      };
    }
    if (status === HttpStatus.NOT_FOUND) {
      return {
        title: 'Not Found',
        code: 'ERR_NOT_FOUND_404',
        typeSlug: 'not-found',
      };
    }
    if (status === HttpStatus.UNPROCESSABLE_ENTITY) {
      return {
        title: 'Unprocessable Entity',
        code: 'ERR_VALIDATION_422',
        typeSlug: 'validation-error',
      };
    }
    return {
      title: 'Bad Request',
      code: 'ERR_BAD_REQUEST_400',
      typeSlug: 'bad-request',
    };
  }

  private buildInternalSpec(): ProblemSpec {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      title: 'Internal Server Error',
      detail: INTERNAL_ERROR_DETAIL,
      code: 'ERR_INTERNAL_500',
      typeSlug: 'internal-error',
    };
  }
}
