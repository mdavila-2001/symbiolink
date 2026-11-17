package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Locale;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidTemplateSelectionException;

public record TemplatePolicy(String themeId, boolean isPremium, boolean active, long version) {

    private static final long MIN_VERSION = 1L;

    public TemplatePolicy {
        if (themeId == null || themeId.isBlank()) {
            throw new IllegalArgumentException("themeId must not be blank");
        }
        themeId = themeId.trim().toLowerCase(Locale.ROOT);
        if (version < MIN_VERSION) {
            throw new IllegalArgumentException("version must be >= 1");
        }
    }

    public static TemplatePolicy defaultFallback() {
        return new TemplatePolicy(Profile.DEFAULT_THEME_ID, false, true, MIN_VERSION);
    }

    public boolean requiresPremiumReset() {
        return isPremium || !active;
    }

    public void ensureSelectableFor(Entitlements entitlements) {
        Objects.requireNonNull(entitlements, "entitlements must not be null");
        if (!active) {
            throw new InvalidTemplateSelectionException(
                    "Template '" + themeId + "' is inactive or unavailable.");
        }
        if (isPremium) {
            entitlements.ensureCanSelectPremiumTemplate();
        }
    }
}
