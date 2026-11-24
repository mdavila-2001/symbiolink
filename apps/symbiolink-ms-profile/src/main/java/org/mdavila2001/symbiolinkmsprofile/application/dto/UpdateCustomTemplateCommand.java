package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Map;
import java.util.UUID;

public record UpdateCustomTemplateCommand(
        UUID accountId,
        UUID customTemplateId,
        String name,
        String baseTemplateId,
        Map<String, Object> tokens) {
}
