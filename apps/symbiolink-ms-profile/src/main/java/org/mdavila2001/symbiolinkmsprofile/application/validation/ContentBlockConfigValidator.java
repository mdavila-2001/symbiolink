package org.mdavila2001.symbiolinkmsprofile.application.validation;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AvatarUrl;
import org.springframework.stereotype.Component;

@Component
public class ContentBlockConfigValidator {

    private static final int HEADING_MAX_LENGTH = 140;
    private static final int BODY_MAX_LENGTH = 500;
    private static final int CAPTION_MAX_LENGTH = 200;
    private static final int ALT_TEXT_MAX_LENGTH = 200;
    private static final int CONTACT_LABEL_MAX_LENGTH = 120;
    private static final int EMAIL_MAX_LENGTH = 254;
    private static final int LOCATION_MAX_LENGTH = 140;
    private static final int DIVIDER_LABEL_MAX_LENGTH = 80;
    private static final int DIVIDER_STYLE_MAX_LENGTH = 16;
    private static final int DIVIDER_MIN_SPACING_PX = 4;
    private static final int DIVIDER_MAX_SPACING_PX = 64;
    private static final int LINK_MAX_LENGTH = AvatarUrl.MAX_LENGTH;
    private static final int WEBSITE_MAX_LENGTH = 512;

    private static final String FIELD_HEADING = "heading";
    private static final String FIELD_TEXT = "text";
    private static final String FIELD_BODY = "body";
    private static final String FIELD_CAPTION = "caption";
    private static final String FIELD_IMAGE_URL = "imageUrl";
    private static final String FIELD_ALT_TEXT = "altText";
    private static final String FIELD_LINK_URL = "linkUrl";
    private static final String FIELD_LABEL = "label";
    private static final String FIELD_STYLE = "style";
    private static final String FIELD_SPACING_PX = "spacingPx";
    private static final String FIELD_EMAIL = "email";
    private static final String FIELD_PHONE = "phone";
    private static final String FIELD_LOCATION = "location";
    private static final String FIELD_WEBSITE = "website";
    private static final Set<String> ALLOWED_DIVIDER_STYLES = Set.of("SOLID", "DASHED", "SPACE");
    private static final String BLOCK_FIELD_PREFIX = "Block field '";
    private static final String JSON_OBJECT_REQUIRED_MSG = "Block configuration must be a JSON object";

    private static final Pattern PHONE_PATTERN = Pattern.compile("^[0-9+().\\s-]{5,40}$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s<>]+@[^@\\s<>]+\\.[^@\\s<>]+$");

    private final ObjectMapper objectMapper;

    public ContentBlockConfigValidator(ObjectMapper objectMapper) {
        this.objectMapper = Objects.requireNonNull(objectMapper, "objectMapper must not be null");
    }

    public String validate(BlockType type, String rawConfiguration) {
        Objects.requireNonNull(type, "BlockType must not be null");
        JsonNode tree = parseJsonObject(rawConfiguration);
        switch (type) {
            case HEADER -> validateHeader(tree);
            case MEDIA_EMBED -> validateMediaEmbed(tree);
            case CONTACT -> validateContact(tree);
            case DIVIDER -> validateDivider(tree);
            case LINK, CONTAINER, SOCIALS_GROUP -> {
                // Non-custom block types only require a valid JSON object payload.
            }
        }
        return rawConfiguration;
    }

    private JsonNode parseJsonObject(String rawConfiguration) {
        if (rawConfiguration == null || rawConfiguration.isBlank()) {
            throw new InvalidBlockException(JSON_OBJECT_REQUIRED_MSG);
        }
        try {
            JsonNode tree = objectMapper.readTree(rawConfiguration);
            if (!tree.isObject()) {
                throw new InvalidBlockException(JSON_OBJECT_REQUIRED_MSG);
            }
            return tree;
        } catch (JsonProcessingException ex) {
            throw new InvalidBlockException("Block configuration must be valid JSON");
        }
    }

    private void validateHeader(JsonNode tree) {
        String heading = readOptionalText(tree, FIELD_HEADING, HEADING_MAX_LENGTH);
        String fallbackText = readOptionalText(tree, FIELD_TEXT, HEADING_MAX_LENGTH);
        if (heading.isEmpty() && fallbackText.isEmpty()) {
            throw new InvalidBlockException("HEADER block requires a non-blank heading");
        }
        readOptionalText(tree, FIELD_BODY, BODY_MAX_LENGTH);
    }

    private void validateMediaEmbed(JsonNode tree) {
        readRequiredText(tree, FIELD_CAPTION, CAPTION_MAX_LENGTH);
        String imageUrl = readRequiredText(tree, FIELD_IMAGE_URL, LINK_MAX_LENGTH);
        validateSafeImageUrl(imageUrl);
        readOptionalText(tree, FIELD_ALT_TEXT, ALT_TEXT_MAX_LENGTH);
        String linkUrl = readOptionalText(tree, FIELD_LINK_URL, LINK_MAX_LENGTH);
        if (!linkUrl.isEmpty()) {
            validateSafeHttpsUrl(linkUrl, LINK_MAX_LENGTH);
        }
    }

    private void validateContact(JsonNode tree) {
        readRequiredText(tree, FIELD_LABEL, CONTACT_LABEL_MAX_LENGTH);
        String email = readValidatedEmail(tree);
        String phone = readValidatedPhone(tree);
        String location = readOptionalText(tree, FIELD_LOCATION, LOCATION_MAX_LENGTH);
        String website = readValidatedWebsite(tree);
        if (email.isEmpty() && phone.isEmpty() && location.isEmpty() && website.isEmpty()) {
            throw new InvalidBlockException(
                    "CONTACT block requires at least one of email, phone, location, or website");
        }
    }

    private void validateDivider(JsonNode tree) {
        String rawStyle = readOptionalText(tree, FIELD_STYLE, DIVIDER_STYLE_MAX_LENGTH);
        if (!rawStyle.isEmpty() && !ALLOWED_DIVIDER_STYLES.contains(rawStyle.toUpperCase(Locale.ROOT))) {
            throw new InvalidBlockException("DIVIDER style must be SOLID, DASHED, or SPACE");
        }
        readOptionalText(tree, FIELD_LABEL, DIVIDER_LABEL_MAX_LENGTH);
        validateOptionalSpacing(tree);
    }

    private void validateOptionalSpacing(JsonNode tree) {
        JsonNode spacingNode = tree.get(FIELD_SPACING_PX);
        if (spacingNode == null || spacingNode.isNull()) {
            return;
        }
        if (!spacingNode.isIntegralNumber()) {
            throw new InvalidBlockException(
                    BLOCK_FIELD_PREFIX + FIELD_SPACING_PX + "' must be an integer between "
                            + DIVIDER_MIN_SPACING_PX + " and " + DIVIDER_MAX_SPACING_PX);
        }
        int spacing = spacingNode.asInt();
        if (spacing < DIVIDER_MIN_SPACING_PX || spacing > DIVIDER_MAX_SPACING_PX) {
            throw new InvalidBlockException(
                    BLOCK_FIELD_PREFIX + FIELD_SPACING_PX + "' must be between "
                            + DIVIDER_MIN_SPACING_PX + " and " + DIVIDER_MAX_SPACING_PX);
        }
    }

    private String readValidatedEmail(JsonNode tree) {
        String email = readOptionalText(tree, FIELD_EMAIL, EMAIL_MAX_LENGTH);
        if (!email.isEmpty() && !EMAIL_PATTERN.matcher(email).matches()) {
            throw new InvalidBlockException("CONTACT email format is invalid");
        }
        return email;
    }

    private String readValidatedPhone(JsonNode tree) {
        String phone = readOptionalText(tree, FIELD_PHONE, CONTACT_LABEL_MAX_LENGTH);
        if (!phone.isEmpty() && !PHONE_PATTERN.matcher(phone).matches()) {
            throw new InvalidBlockException("CONTACT phone format is invalid");
        }
        return phone;
    }

    private String readValidatedWebsite(JsonNode tree) {
        String website = readOptionalText(tree, FIELD_WEBSITE, WEBSITE_MAX_LENGTH);
        if (!website.isEmpty()) {
            validateSafeHttpsUrl(website, WEBSITE_MAX_LENGTH);
        }
        return website;
    }

    private String readRequiredText(JsonNode tree, String fieldName, int maxLength) {
        String value = readOptionalText(tree, fieldName, maxLength);
        if (value.isEmpty()) {
            throw new InvalidBlockException(BLOCK_FIELD_PREFIX + fieldName + "' is required");
        }
        return value;
    }

    private String readOptionalText(JsonNode tree, String fieldName, int maxLength) {
        JsonNode node = tree.get(fieldName);
        if (node == null || node.isNull()) {
            return "";
        }
        if (!node.isTextual()) {
            throw new InvalidBlockException(BLOCK_FIELD_PREFIX + fieldName + "' must be a text string");
        }
        String trimmed = node.asText().trim();
        if (trimmed.length() > maxLength) {
            throw new InvalidBlockException(
                    BLOCK_FIELD_PREFIX + fieldName + "' must not exceed " + maxLength + " characters");
        }
        assertNoHtmlBrackets(trimmed, fieldName);
        return trimmed;
    }

    private void assertNoHtmlBrackets(String value, String fieldName) {
        if (value.indexOf('<') >= 0 || value.indexOf('>') >= 0) {
            throw new InvalidBlockException(BLOCK_FIELD_PREFIX + fieldName + "' must not contain HTML tags");
        }
    }

    private void validateSafeImageUrl(String rawUrl) {
        try {
            new AvatarUrl(rawUrl);
        } catch (InvalidAvatarUrlException ex) {
            throw new InvalidBlockException(ex.getMessage());
        }
    }

    private void validateSafeHttpsUrl(String rawUrl, int maxLength) {
        try {
            AvatarUrl.requireHttpsUrl(rawUrl, maxLength);
        } catch (InvalidAvatarUrlException ex) {
            throw new InvalidBlockException(ex.getMessage());
        }
    }
}
