package org.mdavila2001.symbiolinkmspayment.presentation.handler;

import java.net.URI;
import org.springframework.http.HttpStatus;

public enum ProblemCode {
    DUPLICATE_PENDING_PAYMENT(
            HttpStatus.CONFLICT,
            "Duplicate Pending Payment",
            "ERR_DUPLICATE_PENDING_PAYMENT_409",
            "https://errors.symbiolink.io/v1/duplicate-pending-payment"),
    PAYMENT_NOT_FOUND(
            HttpStatus.NOT_FOUND,
            "Payment Not Found",
            "ERR_PAYMENT_NOT_FOUND_404",
            "https://errors.symbiolink.io/v1/payment-not-found"),
    INVALID_PAYMENT_STATE(
            HttpStatus.CONFLICT,
            "Invalid Payment State",
            "ERR_INVALID_PAYMENT_STATE_409",
            "https://errors.symbiolink.io/v1/invalid-payment-state"),
    INVALID_WEBHOOK_SIGNATURE(
            HttpStatus.UNAUTHORIZED,
            "Invalid Webhook Signature",
            "ERR_INVALID_WEBHOOK_SIGNATURE_401",
            "https://errors.symbiolink.io/v1/invalid-webhook-signature"),
    FORBIDDEN(
            HttpStatus.FORBIDDEN,
            "Forbidden",
            "ERR_FORBIDDEN_403",
            "https://errors.symbiolink.io/v1/forbidden"),
    PAYMENT_CARD_BLOCKED(
            HttpStatus.UNPROCESSABLE_CONTENT,
            "Payment Card Blocked",
            "ERR_PAYMENT_CARD_BLOCKED",
            "https://errors.symbiolink.io/v1/payment-card-blocked"),
    BLOCKED_CARD_NOT_FOUND(
            HttpStatus.NOT_FOUND,
            "Blocked Card Not Found",
            "ERR_BLOCKED_CARD_NOT_FOUND_404",
            "https://errors.symbiolink.io/v1/blocked-card-not-found"),
    INVALID_CARD_STATE(
            HttpStatus.CONFLICT,
            "Invalid Card Block State",
            "ERR_INVALID_CARD_STATE_409",
            "https://errors.symbiolink.io/v1/invalid-card-state"),
    VALIDATION_FAILED(
            HttpStatus.UNPROCESSABLE_CONTENT,
            "Validation Failed",
            "ERR_VALIDATION_422",
            "https://errors.symbiolink.io/v1/validation-failed"),
    MALFORMED_PAYLOAD(
            HttpStatus.BAD_REQUEST,
            "Malformed Payload",
            "ERR_MALFORMED_PAYLOAD_400",
            "https://errors.symbiolink.io/v1/malformed-payload"),
    INTERNAL_SERVER_ERROR(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "Internal Server Error",
            "ERR_INTERNAL_500",
            "https://errors.symbiolink.io/v1/internal-server-error");

    private final HttpStatus status;
    private final String title;
    private final String code;
    private final URI type;

    ProblemCode(HttpStatus status, String title, String code, String type) {
        this.status = status;
        this.title = title;
        this.code = code;
        this.type = URI.create(type);
    }

    public HttpStatus status() { return status; }
    public String title() { return title; }
    public String code() { return code; }
    public URI type() { return type; }
}

