package org.mdavila2001.symbiolinkmsprofile.application.port;

import java.util.UUID;

public interface ProcessedEventRepository {

    boolean existsByEventId(UUID eventId);

    void markProcessed(UUID eventId, String eventType);
}
