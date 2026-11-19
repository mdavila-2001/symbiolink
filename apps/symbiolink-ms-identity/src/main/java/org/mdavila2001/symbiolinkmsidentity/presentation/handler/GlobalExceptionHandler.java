package org.mdavila2001.symbiolinkmsidentity.presentation.handler;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountLockedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountNotFoundException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountPendingVerificationException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.CannotSuspendSelfException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.IdentityDomainException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountFilterException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidCredentialsException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidPaginationException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidRefreshTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.WeakPasswordException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String UNREADABLE_PAYLOAD = "Malformed or unreadable request payload.";
    private static final String INTERNAL_DETAIL = "An unexpected internal error occurred.";
    private static final String NOT_FOUND_DETAIL = "The requested resource does not exist.";

    private final Clock clock;

    public GlobalExceptionHandler(Clock clock) {
        this.clock = clock;
    }

    @ExceptionHandler(IdentityDomainException.class)
    public ResponseEntity<ProblemDetail> onDomainViolation(
            IdentityDomainException ex, HttpServletRequest request) {
        ResponseEntity<ProblemDetail> response = respond(codeFor(ex), ex.getMessage(), request);
        if (ex instanceof AccountLockedException locked) {
            return ResponseEntity.status(response.getStatusCode())
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(secondsUntil(locked.lockedUntil())))
                    .body(response.getBody());
        }
        return response;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> onInvalidBody(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(GlobalExceptionHandler::describe)
                .collect(Collectors.joining("; "));
        return respond(ProblemCode.VALIDATION_ERROR, detail, request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> onUnreadableBody(HttpServletRequest request) {
        return respond(ProblemCode.VALIDATION_ERROR, UNREADABLE_PAYLOAD, request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ProblemDetail> onUnknownRoute(HttpServletRequest request) {
        return respond(ProblemCode.NOT_FOUND, NOT_FOUND_DETAIL, request);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> onMalformedPathValue(
            MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return respond(ProblemCode.VALIDATION_ERROR, "Invalid value for '" + ex.getName() + "'.", request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> onUnexpected(Exception ex, HttpServletRequest request) {
        LOGGER.error("Unhandled exception on {}", request.getRequestURI(), ex);
        return respond(ProblemCode.INTERNAL_ERROR, INTERNAL_DETAIL, request);
    }

    ResponseEntity<ProblemDetail> respond(ProblemCode code, String detail, HttpServletRequest request) {
        ProblemDetail problem = ProblemResponses.problem(code, detail, request.getRequestURI(), clock);
        return ResponseEntity.status(code.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private long secondsUntil(Instant lockedUntil) {
        long seconds = Duration.between(clock.instant(), lockedUntil).toSeconds() + 1;
        return Math.max(1, seconds);
    }

    static ProblemCode codeFor(IdentityDomainException ex) {
        return switch (ex) {
            case EmailAlreadyExistsException _ -> ProblemCode.EMAIL_ALREADY_EXISTS;
            case InvalidCredentialsException _ -> ProblemCode.INVALID_CREDENTIALS;
            case AccountSuspendedException _ -> ProblemCode.ACCOUNT_SUSPENDED;
            case AccountPendingVerificationException _ -> ProblemCode.ACCOUNT_PENDING_VERIFICATION;
            case AccountLockedException _ -> ProblemCode.ACCOUNT_LOCKED;
            case InvalidRefreshTokenException _ -> ProblemCode.INVALID_REFRESH_TOKEN;
            case InvalidAccessTokenException _ -> ProblemCode.UNAUTHENTICATED;
            case InvalidEmailException _ -> ProblemCode.VALIDATION_ERROR;
            case InvalidPaginationException _ -> ProblemCode.VALIDATION_ERROR;
            case InvalidAccountFilterException _ -> ProblemCode.VALIDATION_ERROR;
            case WeakPasswordException _ -> ProblemCode.WEAK_PASSWORD;
            case TokenBlacklistUnavailableException _ -> ProblemCode.SESSION_STORE_UNAVAILABLE;
            case AccountNotFoundException _ -> ProblemCode.ACCOUNT_NOT_FOUND;
            case CannotSuspendSelfException _ -> ProblemCode.CANNOT_SUSPEND_SELF;
            case InvalidAccountTransitionException _ -> ProblemCode.INVALID_ACCOUNT_TRANSITION;
            default -> ProblemCode.INTERNAL_ERROR;
        };
    }

    private static String describe(FieldError error) {
        return error.getField() + ": " + error.getDefaultMessage();
    }
}
