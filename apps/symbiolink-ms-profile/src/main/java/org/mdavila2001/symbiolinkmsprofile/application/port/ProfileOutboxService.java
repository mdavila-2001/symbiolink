package org.mdavila2001.symbiolinkmsprofile.application.port;

import java.util.UUID;

public interface ProfileOutboxService {

    void recordEvent(String aggregateType, String aggregateId, String eventType, String payloadJson);
}
