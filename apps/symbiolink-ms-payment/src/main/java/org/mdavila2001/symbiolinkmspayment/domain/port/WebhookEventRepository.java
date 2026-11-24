package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.util.Optional;

public interface WebhookEventRepository {

    boolean registerEvent(String provider, String providerEventId, String eventType, String payload);

    void markProcessed(String provider, String providerEventId);

    boolean isProcessed(String provider, String providerEventId);
}

