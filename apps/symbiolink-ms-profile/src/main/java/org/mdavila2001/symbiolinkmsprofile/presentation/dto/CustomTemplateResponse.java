package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CustomTemplateView;

public record CustomTemplateResponse(
        UUID id,
        UUID accountId,
        String name,
        String baseTemplateId,
        Map<String, Object> tokens,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {

    public static CustomTemplateResponse from(CustomTemplateView view) {
        return new CustomTemplateResponse(
                view.id(),
                view.accountId(),
                view.name(),
                view.baseTemplateId(),
                view.tokens(),
                view.active(),
                view.createdAt(),
                view.updatedAt());
    }
}
