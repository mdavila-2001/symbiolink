package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Map;
import java.util.UUID;

public record CreateCustomTemplateCommand(
        UUID accountId,
        String name,
        String baseTemplateId,
        Map<String, Object> tokens) {
}
