package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;

public record Entitlements(AccountId accountId, int maxProfiles, int maxActiveLinks) {

    public static final String BASIC_TIER = "BASICO";
    public static final int BASIC_MAX_PROFILES = 1;
    public static final int BASIC_MAX_ACTIVE_LINKS = 5;
    private static final int MIN_ALLOWED_QUOTA = 1;

    public Entitlements {
        Objects.requireNonNull(accountId, "accountId must not be null");
        if (maxProfiles < MIN_ALLOWED_QUOTA || maxActiveLinks < MIN_ALLOWED_QUOTA) {
            throw new IllegalArgumentException("Quota limits must be >= 1");
        }
    }

    public static Entitlements basicFor(AccountId accountId) {
        return new Entitlements(accountId, BASIC_MAX_PROFILES, BASIC_MAX_ACTIVE_LINKS);
    }

    public void ensureCanCreateProfile(long currentProfiles) {
        if (currentProfiles >= maxProfiles) {
            throw new ProfileLimitReachedException(maxProfiles);
        }
    }
}
