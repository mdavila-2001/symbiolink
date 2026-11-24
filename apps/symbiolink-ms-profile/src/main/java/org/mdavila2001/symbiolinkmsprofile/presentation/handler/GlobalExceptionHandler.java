package org.mdavila2001.symbiolinkmsprofile.presentation.handler;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.time.Instant;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetPublicProfileUseCase.ProfileNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetPublicProfileUseCase.ProfileSuspendedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CustomTemplateNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.DuplicateLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidTemplateSelectionException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidUsernameException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkSourceNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileDomainException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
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
    private static final String X_ROBOTS_TAG_HEADER = "X-Robots-Tag";
    private static final String NOINDEX_NOFOLLOW = "noindex, nofollow";
    private static final String GENERIC_INTERNAL_DETAIL = "An unexpected internal error occurred.";
    private static final String MALFORMED_PAYLOAD_DETAIL = "Malformed or unreadable request payload.";

    @ExceptionHandler(ProfileLimitReachedException.class)
    public ResponseEntity<ProblemDetail> handleProfileQuotaReached(
            ProfileLimitReachedException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.PROFILE_QUOTA_REACHED, ex.getMessage(), request);
    }

    @ExceptionHandler(LinkLimitReachedException.class)
    public ResponseEntity<ProblemDetail> handleLinkQuotaReached(
            LinkLimitReachedException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.LINK_QUOTA_REACHED, ex.getMessage(), request);
    }

    @ExceptionHandler(ProfileNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleProfileNotFound(
            ProfileNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.PROFILE_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(ProfileSuspendedException.class)
    public ResponseEntity<ProblemDetail> handleProfileSuspended(
            ProfileSuspendedException ex,
            HttpServletRequest request) {
        ProblemDetail problem = buildProblem(
                ProblemCode.PROFILE_SUSPENDED, ex.getMessage(), request);
        return ResponseEntity.status(ProblemCode.PROFILE_SUSPENDED.status())
                .header(X_ROBOTS_TAG_HEADER, NOINDEX_NOFOLLOW)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(LinkNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleLinkNotFound(
            LinkNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.LINK_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(LinkSourceNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleLinkSourceNotFound(
            LinkSourceNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.LINK_SOURCE_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(CustomTemplateNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleCustomTemplateNotFound(
            CustomTemplateNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.CUSTOM_TEMPLATE_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(DuplicateLinkSourceException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateLinkSource(
            DuplicateLinkSourceException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.LINK_SOURCE_CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler({
        InvalidAvatarUrlException.class,
        InvalidLinkException.class,
        InvalidLinkSourceException.class,
        InvalidBlockException.class,
        InvalidCustomTemplateException.class,
        InvalidTemplateSelectionException.class,
        InvalidSocialLinkException.class
    })
    public ResponseEntity<ProblemDetail> handleDomainValidation(
            ProfileDomainException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.VALIDATION_ERROR, ex.getMessage(), request);
    }

    @ExceptionHandler(CapabilityDeniedException.class)
    public ResponseEntity<ProblemDetail> handleCapabilityDenied(
            CapabilityDeniedException ex,
            HttpServletRequest request) {
        return buildAndWrap(mapCapabilityFailure(ex.failure()), ex.getMessage(), request);
    }

    private static ProblemCode mapCapabilityFailure(CapabilityFailure failure) {
        return switch (failure) {
            case LINK_SCHEDULE_REJECTED -> ProblemCode.LINK_SCHEDULE_REJECTED;
            case BRANDING_HIDE_REJECTED -> ProblemCode.BRANDING_HIDE_REJECTED;
            case TEMPLATE_SELECTION_REJECTED -> ProblemCode.TEMPLATE_SELECTION_REJECTED;
            case CUSTOM_TEMPLATE_QUOTA_REJECTED -> ProblemCode.CUSTOM_TEMPLATE_QUOTA_REACHED;
        };
    }

    @ExceptionHandler(ProfileAccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleProfileAccessDenied(
            ProfileAccessDeniedException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.PROFILE_ACCESS_DENIED, ex.getMessage(), request);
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

    @ExceptionHandler(UsernameAlreadyTakenException.class)
    public ResponseEntity<ProblemDetail> handleUsernameAlreadyTaken(
            UsernameAlreadyTakenException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.USERNAME_TAKEN, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidStateTransitionException.class)
    public ResponseEntity<ProblemDetail> handleInvalidStateTransition(
            InvalidStateTransitionException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.INVALID_STATE, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidUsernameException.class)
    public ResponseEntity<ProblemDetail> handleInvalidUsername(
            InvalidUsernameException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.USERNAME_INVALID, ex.getMessage(), request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.VALIDATION_ERROR, formatFieldErrors(ex), request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleUnreadablePayload(
            HttpMessageNotReadableException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.VALIDATION_ERROR, MALFORMED_PAYLOAD_DETAIL, request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(
            Exception ex,
            HttpServletRequest request) {
        LOGGER.error("Unhandled exception on {}", request.getRequestURI(), ex);
        return buildAndWrap(ProblemCode.INTERNAL_ERROR, GENERIC_INTERNAL_DETAIL, request);
    }

    private ResponseEntity<ProblemDetail> buildAndWrap(
            ProblemCode problemCode,
            String detail,
            HttpServletRequest request) {
        ProblemDetail problem = buildProblem(problemCode, detail, request);
        return ResponseEntity.status(problemCode.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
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
