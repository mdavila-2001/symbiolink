package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;

class JacksonCustomTemplateTokensCodecAdapterTest {

    private final JacksonCustomTemplateTokensCodecAdapter codec =
            new JacksonCustomTemplateTokensCodecAdapter(new ObjectMapper());

    private static Map<String, Object> validTokens() {
        Map<String, Object> tokens = new HashMap<>();
        tokens.put("global", new HashMap<>(Map.of("fontFamily", "Inter", "backgroundColor", "#05070E")));
        tokens.put("card", new HashMap<>(Map.of("backgroundColor", "#0F172A", "borderRadius", "12px")));
        tokens.put("button", new HashMap<>(Map.of("variant", "SOLID", "backgroundColor", "#0EA5E9")));
        tokens.put("avatar", new HashMap<>(Map.of("borderColor", "#38BDF8")));
        tokens.put("animation", new HashMap<>(Map.of("enabled", true, "type", "FADE")));
        return tokens;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> section(Map<String, Object> tokens, String name) {
        return (Map<String, Object>) tokens.get(name);
    }

    @Test
    void acceptsAWellFormedTokenSet() {
        assertThat(codec.canonicalizeAndValidate(validTokens())).contains("\"global\"");
    }

    @Test
    void rejectsAnEmptyOrIncompleteTokenSet() {
        assertThatThrownBy(() -> codec.canonicalizeAndValidate(Map.of()))
                .isInstanceOf(InvalidCustomTemplateException.class);
        Map<String, Object> incomplete = validTokens();
        incomplete.remove("avatar");
        assertThatThrownBy(() -> codec.canonicalizeAndValidate(incomplete))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }

    @Test
    void rejectsATokenNameThatCouldBreakOutOfACssRule() {
        Map<String, Object> tokens = validTokens();
        tokens.put("customCssVariables", Map.of("--a:red}</style><script>x</script>", "x"));

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class)
                .hasMessageContaining("Invalid token name");
    }

    @Test
    void walksListsLookingForUnsafeValues() {
        Map<String, Object> tokens = validTokens();
        section(tokens, "global").put("fonts", List.of("Inter", "</style><script>x</script>"));

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }

    @Test
    void rejectsUrlFunctionsThatLeakTheVisitorIp() {
        Map<String, Object> tokens = validTokens();
        section(tokens, "global").put("fontFamily", "x url(https://tracker.example/p.gif)");

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }

    @Test
    void rejectsAnInvalidHexColor() {
        Map<String, Object> tokens = validTokens();
        section(tokens, "card").put("backgroundColor", "red");

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class)
                .hasMessageContaining("backgroundColor");
    }

    @Test
    void rejectsTokensLargerThanTheLimit() {
        Map<String, Object> tokens = validTokens();
        Map<String, Object> variables = new HashMap<>();
        for (int i = 0; i < 400; i++) {
            variables.put("--sl-var-" + i, "x".repeat(60));
        }
        tokens.put("customCssVariables", variables);

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class)
                .hasMessageContaining("exceed");
    }

    @Test
    void acceptsMediaUploadedToMsMediaAndHttpsImagesButNotPlainHttp() {
        Map<String, Object> uploaded = validTokens();
        uploaded.put("backgroundMedia", Map.of(
                "type", "IMAGE",
                "url", "/api/v1/media/files/7a1f2c3d/94779f12/abcdef0123456789.webp"));
        assertThat(codec.canonicalizeAndValidate(uploaded)).contains("backgroundMedia");

        Map<String, Object> https = validTokens();
        https.put("backgroundMedia", Map.of("type", "IMAGE", "url", "https://cdn.example.com/bg.webp"));
        assertThat(codec.canonicalizeAndValidate(https)).contains("cdn.example.com");

        Map<String, Object> plainHttp = validTokens();
        plainHttp.put("backgroundMedia", Map.of("type", "IMAGE", "url", "http://cdn.example.com/bg.webp"));
        assertThatThrownBy(() -> codec.canonicalizeAndValidate(plainHttp))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }

    @Test
    void rejectsAPathTraversalInTheMediaPath() {
        Map<String, Object> tokens = validTokens();
        tokens.put("backgroundMedia", Map.of("type", "IMAGE", "url", "/api/v1/media/files/../../admin"));

        assertThatThrownBy(() -> codec.canonicalizeAndValidate(tokens))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }
}
