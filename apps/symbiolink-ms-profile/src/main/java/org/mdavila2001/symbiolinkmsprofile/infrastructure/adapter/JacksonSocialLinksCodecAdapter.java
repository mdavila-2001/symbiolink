package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;
import org.springframework.stereotype.Component;

@Component
public class JacksonSocialLinksCodecAdapter implements SocialLinksCodec {

    private static final String SOCIAL_LINKS_FIELD = "socialLinks";
    private static final String ID_FIELD = "id";
    private static final String PLATFORM_FIELD = "platform";
    private static final String SOURCE_CODE_FIELD = "sourceCode";
    private static final String URL_FIELD = "url";

    private final ObjectMapper objectMapper;

    public JacksonSocialLinksCodecAdapter(ObjectMapper objectMapper) {
        this.objectMapper = Objects.requireNonNull(objectMapper, "objectMapper must not be null");
    }

    @Override
    public String serialize(List<SocialLink> links) {
        Objects.requireNonNull(links, "links must not be null");
        List<StoredItem> items = links.stream()
                .map(link -> new StoredItem(
                        link.id().toString(),
                        link.sourceCode().code(),
                        link.sourceCode().code(),
                        link.url()))
                .toList();
        try {
            return objectMapper.writeValueAsString(new StoredGroup(items));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize social links block.", ex);
        }
    }

    @Override
    public List<SocialLink> deserialize(String rawConfiguration) {
        if (rawConfiguration == null || rawConfiguration.isBlank()) {
            return List.of();
        }
        JsonNode root = parseTree(rawConfiguration);
        JsonNode arrayNode = extractArrayNode(root);
        if (arrayNode == null || !arrayNode.isArray()) {
            return List.of();
        }
        return parseItems(arrayNode);
    }

    private JsonNode parseTree(String rawConfiguration) {
        try {
            return objectMapper.readTree(rawConfiguration);
        } catch (JsonProcessingException ex) {
            throw new InvalidSocialLinkException("Invalid social links JSON configuration.");
        }
    }

    private static JsonNode extractArrayNode(JsonNode root) {
        if (root.isArray()) {
            return root;
        }
        return root.get(SOCIAL_LINKS_FIELD);
    }

    private static List<SocialLink> parseItems(JsonNode arrayNode) {
        List<SocialLink> result = new ArrayList<>();
        for (JsonNode entry : arrayNode) {
            String sourceCode = entry.path(SOURCE_CODE_FIELD).asText("");
            String code = !sourceCode.isBlank() ? sourceCode : entry.path(PLATFORM_FIELD).asText("");
            String url = entry.path(URL_FIELD).asText("");
            UUID resolvedId = resolveItemId(entry.path(ID_FIELD).asText(""), code, url);
            result.add(SocialLink.of(resolvedId, code, url));
        }
        return SocialLink.validateCollection(result);
    }

    private static UUID resolveItemId(String rawId, String code, String url) {
        if (rawId != null && !rawId.isBlank()) {
            try {
                return UUID.fromString(rawId.trim());
            } catch (IllegalArgumentException ignored) {
                // Fallback determinista para registros heredados con id no estándar.
            }
        }
        return SocialLink.deterministicLegacyId(LinkSourceCode.of(code), url);
    }

    private record StoredGroup(List<StoredItem> socialLinks) {
    }

    private record StoredItem(String id, String platform, String sourceCode, String url) {
    }
}
