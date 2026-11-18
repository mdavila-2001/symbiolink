package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Arrays;
import java.util.Locale;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;

public enum SocialPlatform {
    INSTAGRAM("instagram"),
    YOUTUBE("youtube"),
    TIKTOK("tiktok"),
    X("x"),
    GITHUB("github"),
    LINKEDIN("linkedin"),
    FACEBOOK("facebook"),
    TWITCH("twitch");

    private final String code;

    SocialPlatform(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    public static SocialPlatform fromRaw(String rawPlatform) {
        if (rawPlatform == null || rawPlatform.isBlank()) {
            throw new InvalidSocialLinkException("Social platform is required.");
        }
        String normalized = rawPlatform.trim().toLowerCase(Locale.ROOT);
        return Arrays.stream(values())
                .filter(candidate -> candidate.code.equals(normalized))
                .findFirst()
                .orElseThrow(() -> new InvalidSocialLinkException(
                        "Unsupported social platform: " + rawPlatform));
    }
}
