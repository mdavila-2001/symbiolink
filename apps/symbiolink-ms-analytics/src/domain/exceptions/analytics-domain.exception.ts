export const ERR_UNAUTHENTICATED = 'ERR_UNAUTHENTICATED_401';
export const ERR_PROFILE_ACCESS_DENIED = 'ERR_PROFILE_ACCESS_DENIED_403';
export const ERR_ANALYTICS_PERIOD_RESTRICTED = 'ERR_ANALYTICS_PERIOD_RESTRICTED_403';
export const ERR_VALIDATION = 'ERR_VALIDATION_422';
export const ERR_ANALYTICS_BROKER_UNAVAILABLE = 'ERR_ANALYTICS_BROKER_UNAVAILABLE_503';

export abstract class AnalyticsDomainException extends Error {
  protected constructor(
    public readonly statusCode: number,
    public readonly code: string,
    public readonly title: string,
    public readonly typeSlug: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class AnalyticsValidationException extends AnalyticsDomainException {
  public constructor(detail: string) {
    super(422, ERR_VALIDATION, 'Validation Error', 'validation-error', detail);
  }
}

export class AnalyticsUnauthenticatedException extends AnalyticsDomainException {
  public constructor(detail = 'Missing required X-Account-Id header') {
    super(401, ERR_UNAUTHENTICATED, 'Unauthenticated', 'unauthenticated', detail);
  }
}

export class ProfileAccessDeniedException extends AnalyticsDomainException {
  public constructor(detail = 'Profile does not belong to the authenticated account') {
    super(
      403,
      ERR_PROFILE_ACCESS_DENIED,
      'Profile Access Denied',
      'profile-access-denied',
      detail,
    );
  }
}

export class AnalyticsPeriodRestrictedException extends AnalyticsDomainException {
  public constructor(
    detail = 'Basic plan analytics are restricted to the last 7 UTC days; upgrade to Pro for up to 90 days.',
  ) {
    super(
      403,
      ERR_ANALYTICS_PERIOD_RESTRICTED,
      'Analytics Period Restricted',
      'analytics-period-restricted',
      detail,
    );
  }
}

export class AnalyticsBrokerUnavailableException extends AnalyticsDomainException {
  public constructor(detail = 'Analytics message broker is temporarily unavailable.') {
    super(
      503,
      ERR_ANALYTICS_BROKER_UNAVAILABLE,
      'Service Unavailable',
      'service-unavailable',
      detail,
    );
  }
}
