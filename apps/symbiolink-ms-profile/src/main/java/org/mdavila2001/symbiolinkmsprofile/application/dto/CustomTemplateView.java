package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record CustomTemplateView(
        UUID id,
        UUID accountId,
        String name,
        String baseTemplateId,
        Map<String, Object> tokens,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {
}
