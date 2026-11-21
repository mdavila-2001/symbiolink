package org.mdavila2001.symbiolinkmsprofile.application.validation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;

class ContentBlockConfigValidatorTest {

    private static final String MEDIA_IMAGE_PATH =
            "/api/v1/media/files/acc-1/prof-1/hash123.webp";

    private final ContentBlockConfigValidator validator = new ContentBlockConfigValidator(new ObjectMapper());

    @Test
    void acceptsValidHeaderMediaEmbedAndContactPayloads() {
        String headerJson = "{\"heading\":\"Portfolio\",\"body\":\"Backend & Cloud architecture\"}";
        String legacyHeaderJson = "{\"text\":\"Welcome\"}";
        String mediaJson = "{\"caption\":\"Architecture diagram\",\"imageUrl\":\"" + MEDIA_IMAGE_PATH
                + "\",\"altText\":\"Hexagonal preview\",\"linkUrl\":\"https://symbiolink.io/arch\"}";
        String contactJson = "{\"label\":\"Business Inquiries\",\"email\":\"hello@symbiolink.io\","
                + "\"phone\":\"+591 700-12345\",\"location\":\"La Paz, BO\",\"website\":\"https://symbiolink.io\"}";
        String dividerJson = "{\"style\":\"DASHED\",\"label\":\"Destacados\",\"spacingPx\":24}";
        String minimalDividerJson = "{}";

        assertThat(validator.validate(BlockType.HEADER, headerJson)).isEqualTo(headerJson);
        assertThat(validator.validate(BlockType.HEADER, legacyHeaderJson)).isEqualTo(legacyHeaderJson);
        assertThat(validator.validate(BlockType.MEDIA_EMBED, mediaJson)).isEqualTo(mediaJson);
        assertThat(validator.validate(BlockType.CONTACT, contactJson)).isEqualTo(contactJson);
        assertThat(validator.validate(BlockType.DIVIDER, dividerJson)).isEqualTo(dividerJson);
        assertThat(validator.validate(BlockType.DIVIDER, minimalDividerJson)).isEqualTo(minimalDividerJson);
    }

    @Test
    void rejectsInvalidHeaderMediaEmbedAndContactPayloads() {
        assertThatThrownBy(() -> validator.validate(BlockType.HEADER, "{\"body\":\"Missing heading\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(BlockType.HEADER, "{\"heading\":\"<script>alert(1)</script>\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.MEDIA_EMBED, "{\"caption\":\"Shot\",\"imageUrl\":\"http://insecure.local/a.png\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.MEDIA_EMBED,
                "{\"caption\":\"Shot\",\"imageUrl\":\"" + MEDIA_IMAGE_PATH + "\",\"linkUrl\":\"javascript:void(0)\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(BlockType.CONTACT, "{\"label\":\"Reach Out\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.CONTACT, "{\"label\":\"Reach Out\",\"email\":\"not-an-email\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.CONTACT, "{\"label\":\"Reach Out\",\"phone\":\"abc-invalid!\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.DIVIDER, "{\"style\":\"DOTTED\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.DIVIDER, "{\"label\":\"<svg onload=alert(1)>\"}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.DIVIDER, "{\"spacingPx\":2}"))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> validator.validate(
                BlockType.DIVIDER, "{\"spacingPx\":96}"))
                .isInstanceOf(InvalidBlockException.class);
    }

    @Test
    void rejectsSpacingThatOnlyFitsAfterIntegerOverflow() {
        // 4294967300 wraps to 4 when narrowed to an int, which would pass the range check.
        assertThatThrownBy(() -> validator.validate(BlockType.DIVIDER, "{\"spacingPx\":4294967300}"))
                .isInstanceOf(InvalidBlockException.class);
    }
}
