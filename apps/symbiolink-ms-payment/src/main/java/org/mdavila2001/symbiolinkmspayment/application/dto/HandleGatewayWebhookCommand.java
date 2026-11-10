package org.mdavila2001.symbiolinkmspayment.application.dto;

public record HandleGatewayWebhookCommand(
        String provider,
        String rawPayload,
        String signatureHeader,
        String eventId,
        String eventType,
        String sessionId,
        String paymentId,
        String failureReason) {}

