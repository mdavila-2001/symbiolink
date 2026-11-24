package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record UpdateCustomTemplateRequest(
        @NotBlank @Size(min = 2, max = 80) String name,
        String baseTemplateId,
        @NotNull Map<String, Object> tokens) {
}
