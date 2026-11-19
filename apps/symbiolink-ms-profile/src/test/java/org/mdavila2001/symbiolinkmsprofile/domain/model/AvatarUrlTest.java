package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;

class AvatarUrlTest {

    private static final String SAFE_MEDIA_PATH =
            "/api/v1/media/files/3f48b22e-1111-4444-8888-1234567890ab/9a7e4f8c-2222-4444-8888-abcdefabcdef/deadbeef.webp";

    @Test
    void acceptsEmptyBlankSafeMediaPathAndHttpsUrls() {
        assertThat(AvatarUrl.ofOptional(Optional.empty())).isEmpty();
        assertThat(AvatarUrl.ofOptional(Optional.of("   "))).isEmpty();
        assertThat(AvatarUrl.ofOptional(Optional.of("  " + SAFE_MEDIA_PATH + "  ")))
                .contains(new AvatarUrl(SAFE_MEDIA_PATH));
        assertThat(AvatarUrl.ofOptional(Optional.of("https://cdn.symbiolink.io/avatars/alice.webp")))
                .contains(new AvatarUrl("https://cdn.symbiolink.io/avatars/alice.webp"));
    }

    @Test
    void rejectsUnsafeSchemesCredentialsTraversalAndOversizedValues() {
        String oversized = "https://cdn.symbiolink.io/" + "a".repeat(AvatarUrl.MAX_LENGTH);

        assertThatThrownBy(() -> new AvatarUrl("http://cdn.symbiolink.io/avatar.png"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl("javascript:alert(1)"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl("data:image/png;base64,AAAA"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl("https://user:pass@cdn.symbiolink.io/avatar.png"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl("/api/v1/media/files/../../etc/passwd"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl("https://cdn.symbiolink.io/has space.webp"))
                .isInstanceOf(InvalidAvatarUrlException.class);
        assertThatThrownBy(() -> new AvatarUrl(oversized))
                .isInstanceOf(InvalidAvatarUrlException.class);
    }
}
