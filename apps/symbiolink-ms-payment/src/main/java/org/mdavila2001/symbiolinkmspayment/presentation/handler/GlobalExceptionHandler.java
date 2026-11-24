package org.mdavila2001.symbiolinkmspayment.presentation.handler;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.time.Instant;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmspayment.domain.exception.BlockedCardNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.CardBlockedException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.DuplicatePendingPaymentException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidCardBlockStateException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidSimulatedCardException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidWebhookSignatureException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String CODE_PROPERTY = "code";
    private static final String TIMESTAMP_PROPERTY = "timestamp";

    @ExceptionHandler(DuplicatePendingPaymentException.class)
    public ResponseEntity<ProblemDetail> handleDuplicatePending(
            DuplicatePendingPaymentException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.DUPLICATE_PENDING_PAYMENT, ex.getMessage(), request);
    }

    @ExceptionHandler(PaymentNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFound(
            PaymentNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.PAYMENT_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidPaymentStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidState(
            InvalidPaymentStateException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.INVALID_PAYMENT_STATE, ex.getMessage(), request);
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ProblemDetail> handleOptimisticLocking(
            ObjectOptimisticLockingFailureException ex,
            HttpServletRequest request) {
        return buildAndWrap(
                ProblemCode.INVALID_PAYMENT_STATE,
                "Concurrent payment state modification detected",
                request);
    }

    @ExceptionHandler(InvalidWebhookSignatureException.class)
    public ResponseEntity<ProblemDetail> handleInvalidSignature(
            InvalidWebhookSignatureException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.INVALID_WEBHOOK_SIGNATURE, ex.getMessage(), request);
    }

    @ExceptionHandler(CardBlockedException.class)
    public ResponseEntity<ProblemDetail> handleCardBlocked(
            CardBlockedException ex,
            HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                ProblemCode.PAYMENT_CARD_BLOCKED.status(), ex.getMessage());
        problem.setTitle(ProblemCode.PAYMENT_CARD_BLOCKED.title());
        problem.setType(ProblemCode.PAYMENT_CARD_BLOCKED.type());
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty(CODE_PROPERTY, ProblemCode.PAYMENT_CARD_BLOCKED.code());
        problem.setProperty(TIMESTAMP_PROPERTY, Instant.now());
        problem.setProperty("cardLast4", ex.cardLast4());
        problem.setProperty("cardBrand", ex.cardBrand().name());
        problem.setProperty("blockedCardId", ex.blockedCardId().toString());
        return ResponseEntity.status(ProblemCode.PAYMENT_CARD_BLOCKED.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(BlockedCardNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleBlockedCardNotFound(
            BlockedCardNotFoundException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.BLOCKED_CARD_NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidCardBlockStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidCardState(
            InvalidCardBlockStateException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.INVALID_CARD_STATE, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidSimulatedCardException.class)
    public ResponseEntity<ProblemDetail> handleInvalidSimulatedCard(
            InvalidSimulatedCardException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.VALIDATION_FAILED, ex.getMessage(), request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleAccessDenied(
            AccessDeniedException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.FORBIDDEN, "Admin role required.", request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest request) {
        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(this::formatFieldError)
                .collect(Collectors.joining("; "));
        return buildAndWrap(ProblemCode.VALIDATION_FAILED, detail, request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleMalformedPayload(
            HttpMessageNotReadableException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.MALFORMED_PAYLOAD, "Malformed request payload", request);
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<ProblemDetail> handleMissingHeader(
            MissingRequestHeaderException ex,
            HttpServletRequest request) {
        return buildAndWrap(
                ProblemCode.MALFORMED_PAYLOAD, "Missing required header: " + ex.getHeaderName(), request);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> handleBadPathOrParameter(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request) {
        return buildAndWrap(ProblemCode.MALFORMED_PAYLOAD, "Invalid value for: " + ex.getName(), request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleGeneric(Exception ex, HttpServletRequest request) {
        LOGGER.error("Unhandled exception at {}", request.getRequestURI(), ex);
        return buildAndWrap(ProblemCode.INTERNAL_SERVER_ERROR, "An internal error occurred", request);
    }

    private ResponseEntity<ProblemDetail> buildAndWrap(
            ProblemCode descriptor,
            String detail,
            HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(descriptor.status(), detail);
        problem.setTitle(descriptor.title());
        problem.setType(descriptor.type());
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty(CODE_PROPERTY, descriptor.code());
        problem.setProperty(TIMESTAMP_PROPERTY, Instant.now());
        return ResponseEntity.status(descriptor.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private String formatFieldError(FieldError error) {
        return error.getField() + ": " + (error.getDefaultMessage() != null ? error.getDefaultMessage() : "invalid");
    }
}

