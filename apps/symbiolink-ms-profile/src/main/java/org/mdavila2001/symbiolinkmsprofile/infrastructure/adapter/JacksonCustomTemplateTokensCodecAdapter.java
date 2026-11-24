package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.application.port.CustomTemplateTokensCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.springframework.stereotype.Component;

@Component
public class JacksonCustomTemplateTokensCodecAdapter implements CustomTemplateTokensCodec {

    private static final List<String> REQUIRED_SECTIONS = List.of("global", "card", "button", "avatar", "animation");
    private static final Set<String> MEDIA_TYPES = Set.of("IMAGE", "VIDEO", "GRADIENT");
    private static final Pattern HEX_COLOR_PATTERN = Pattern.compile("^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$");
    private static final Pattern SAFE_MEDIA_URL = Pattern.compile(
            "^(https://[^\\s\\\\]+|/api/v1/media/files/[A-Za-z0-9_-]+(/[A-Za-z0-9._-]+)*(\\.[A-Za-z0-9]+)?)$");
    private static final Pattern SAFE_TOKEN_KEY = Pattern.compile("^-{0,2}[A-Za-z][A-Za-z0-9-]{0,63}$");
    private static final int MAX_TOKENS_JSON_CHARS = 16_384;
    private static final Pattern SAFE_GRADIENT = Pattern.compile("^(linear|radial|conic)-gradient\\([^;{}<>]+\\)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern UNSAFE_CSS = Pattern.compile("([;{}<>]|javascript:|expression\\(|@import|url\\(|\\\\)", Pattern.CASE_INSENSITIVE);
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final ObjectMapper objectMapper;

    public JacksonCustomTemplateTokensCodecAdapter(ObjectMapper objectMapper) {
        this.objectMapper = Objects.requireNonNull(objectMapper, "objectMapper must not be null");
    }

    @Override
    public String canonicalizeAndValidate(Map<String, Object> tokens) {
        if (tokens == null || tokens.isEmpty()) {
            throw new InvalidCustomTemplateException("Custom template tokens must be a non-empty JSON object.");
        }
        validateRequiredSections(tokens);
        validateEntryMap(tokens, false);
        validateBackgroundMedia(tokens.get("backgroundMedia"));
        return serializeWithinLimit(tokens);
    }

    private String serializeWithinLimit(Map<String, Object> tokens) {
        try {
            String json = objectMapper.writeValueAsString(tokens);
            if (json.length() > MAX_TOKENS_JSON_CHARS) {
                throw new InvalidCustomTemplateException("Custom template tokens exceed " + MAX_TOKENS_JSON_CHARS + " characters.");
            }
            return json;
        } catch (JsonProcessingException ex) {
            throw new InvalidCustomTemplateException("Invalid custom template tokens structure.");
        }
    }

    @Override
    public Map<String, Object> toMap(String tokensJson) {
        try {
            return objectMapper.readValue(tokensJson, MAP_TYPE);
        } catch (JsonProcessingException ex) {
            throw new InvalidCustomTemplateException("Stored custom template tokens are corrupted.");
        }
    }

    private static void validateRequiredSections(Map<String, Object> tokens) {
        for (String section : REQUIRED_SECTIONS) {
            if (!(tokens.get(section) instanceof Map<?, ?>)) {
                throw new InvalidCustomTemplateException("Missing tokens section: " + section);
            }
        }
    }

    private static void validateEntryMap(Map<?, ?> map, boolean insideCustomVars) {
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            String key = String.valueOf(entry.getKey());
            if (!SAFE_TOKEN_KEY.matcher(key).matches()) {
                throw new InvalidCustomTemplateException("Invalid token name: " + key);
            }
            validateValue(key, entry.getValue(), insideCustomVars || "customCssVariables".equals(key));
        }
    }

    private static void validateValue(String key, Object value, boolean insideCustomVars) {
        if (value instanceof Map<?, ?> nested) {
            validateEntryMap(nested, insideCustomVars);
        } else if (value instanceof List<?> items) {
            items.forEach(item -> validateValue(key, item, insideCustomVars));
        } else if (value instanceof String strValue) {
            validateStringToken(key, strValue, insideCustomVars);
        }
    }

    private static void validateStringToken(String key, String value, boolean insideCustomVars) {
        if (UNSAFE_CSS.matcher(value).find()) {
            throw new InvalidCustomTemplateException("Unsafe CSS characters in token: " + key);
        }
        if (!insideCustomVars && key.endsWith("Color") && !HEX_COLOR_PATTERN.matcher(value).matches()) {
            throw new InvalidCustomTemplateException("Invalid hex color for token: " + key);
        }
    }

    private static void validateBackgroundMedia(Object rawMedia) {
        if (rawMedia == null) {
            return;
        }
        if (!(rawMedia instanceof Map<?, ?> media)) {
            throw new InvalidCustomTemplateException("backgroundMedia must be an object or null.");
        }
        String type = media.get("type") != null ? String.valueOf(media.get("type")) : "";
        String url = media.get("url") != null ? String.valueOf(media.get("url")).trim() : "";
        if (!MEDIA_TYPES.contains(type) || url.isEmpty()) {
            throw new InvalidCustomTemplateException("Invalid backgroundMedia type or url.");
        }
        boolean validUrl = "GRADIENT".equals(type)
                ? SAFE_MEDIA_URL.matcher(url).matches() || SAFE_GRADIENT.matcher(url).matches()
                : SAFE_MEDIA_URL.matcher(url).matches();
        if (!validUrl) {
            throw new InvalidCustomTemplateException("Unsafe backgroundMedia.url value.");
        }
    }
}
