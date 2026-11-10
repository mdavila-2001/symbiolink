package org.mdavila2001.symbiolinkmspayment.presentation.dto;

public record MockWebhookRequest(
        String eventId,
        String eventType,
        String sessionId,
        String paymentId,
        String failureReason) {}

