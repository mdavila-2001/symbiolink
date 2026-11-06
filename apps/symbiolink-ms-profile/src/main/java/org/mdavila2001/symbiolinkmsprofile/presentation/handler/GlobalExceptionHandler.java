package org.mdavila2001.symbiolinkmsprofile.presentation.handler;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.time.Instant;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;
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

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String CODE_PROPERTY = "code";
    private static final String TIMESTAMP_PROPERTY = "timestamp";
    private static final String RETRY_AFTER_SECONDS = "5";
    private static final String GENERIC_INTERNAL_DETAIL = "An unexpected internal error occurred.";
    private static final String MALFORMED_PAYLOAD_DETAIL = "Malformed or unreadable request payload.";

    @ExceptionHandler(ProfileLimitReachedException.class)
    public ResponseEntity<ProblemDetail> handleProfileQuotaReached(
            ProfileLimitReachedException ex,
            HttpServletRequest request) {
        ProblemDetail problem = buildProblem(
                ProblemCode.PROFILE_QUOTA_REACHED, ex.getMessage(), request);
        return toResponse(ProblemCode.PROFILE_QUOTA_REACHED, problem);
    }

    @ExceptionHandler(EntitlementsNotReadyException.class)
    public ResponseEntity<ProblemDetail> handleEntitlementsNotReady(
            EntitlementsNotReadyException ex,
            HttpServletRequest request) {
        ProblemDetail problem = buildProblem(
                ProblemCode.ENTITLEMENTS_NOT_READY, ex.getMessage(), request);
        return ResponseEntity.status(ProblemCode.ENTITLEMENTS_NOT_READY.status())
                .header(HttpHeaders.RETRY_AFTER, RETRY_AFTER_SECONDS)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest request) {
        String detail = formatFieldErrors(ex);
        ProblemDetail problem = buildProblem(ProblemCode.VALIDATION_ERROR, detail, request);
        return toResponse(ProblemCode.VALIDATION_ERROR, problem);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleUnreadablePayload(
            HttpMessageNotReadableException ex,
            HttpServletRequest request) {
        ProblemDetail problem = buildProblem(
                ProblemCode.VALIDATION_ERROR, MALFORMED_PAYLOAD_DETAIL, request);
        return toResponse(ProblemCode.VALIDATION_ERROR, problem);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(
            Exception ex,
            HttpServletRequest request) {
        LOGGER.error("Unhandled exception on {}", request.getRequestURI(), ex);
        ProblemDetail problem = buildProblem(
                ProblemCode.INTERNAL_ERROR, GENERIC_INTERNAL_DETAIL, request);
        return toResponse(ProblemCode.INTERNAL_ERROR, problem);
    }

    protected ProblemDetail buildProblem(
            ProblemCode problemCode,
            String detail,
            HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(problemCode.status(), detail);
        problem.setType(problemCode.typeUri());
        problem.setTitle(problemCode.title());
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty(CODE_PROPERTY, problemCode.code());
        problem.setProperty(TIMESTAMP_PROPERTY, Instant.now().toString());
        return problem;
    }

    protected ResponseEntity<ProblemDetail> toResponse(
            ProblemCode problemCode,
            ProblemDetail problem) {
        return ResponseEntity.status(problemCode.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private String formatFieldErrors(MethodArgumentNotValidException ex) {
        return ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(this::describeFieldError)
                .collect(Collectors.joining("; "));
    }

    private String describeFieldError(FieldError error) {
        return error.getField() + ": " + error.getDefaultMessage();
    }
}
