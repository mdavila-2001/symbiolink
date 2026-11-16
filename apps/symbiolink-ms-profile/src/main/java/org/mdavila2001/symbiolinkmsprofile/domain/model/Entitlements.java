package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;

public record Entitlements(
        AccountId accountId,
        String tier,
        int maxProfiles,
        int maxActiveLinks,
        boolean premiumTemplates,
        boolean removeBranding,
        boolean scheduledLinks,
        boolean advancedAnalytics) {

    public static final String BASIC_TIER = "BASICO";
    public static final int BASIC_MAX_PROFILES = 1;
    public static final int BASIC_MAX_ACTIVE_LINKS = 5;
    public static final int UNLIMITED_LINKS = -1;
    private static final int MIN_ALLOWED_QUOTA = 1;

    public Entitlements {
        Objects.requireNonNull(accountId, "accountId must not be null");
        tier = (tier == null || tier.isBlank()) ? BASIC_TIER : tier.trim();
        if (maxProfiles < MIN_ALLOWED_QUOTA) {
            throw new IllegalArgumentException("maxProfiles must be >= 1");
        }
        if (maxActiveLinks != UNLIMITED_LINKS && maxActiveLinks < MIN_ALLOWED_QUOTA) {
            throw new IllegalArgumentException("maxActiveLinks must be -1 or >= 1");
        }
    }

    public Entitlements(AccountId accountId, int maxProfiles, int maxActiveLinks) {
        this(accountId, BASIC_TIER, maxProfiles, maxActiveLinks, false, false, false, false);
    }

    public static Entitlements basicFor(AccountId accountId) {
        return new Entitlements(accountId, BASIC_MAX_PROFILES, BASIC_MAX_ACTIVE_LINKS);
    }

    public void ensureCanCreateProfile(long currentProfiles) {
        if (currentProfiles >= maxProfiles) {
            throw new ProfileLimitReachedException(maxProfiles);
        }
    }

    public void ensureCanActivateLink(long currentActiveLinks) {
        if (maxActiveLinks == UNLIMITED_LINKS) {
            return;
        }
        if (currentActiveLinks >= maxActiveLinks) {
            throw new LinkLimitReachedException(maxActiveLinks);
        }
    }

    public void ensureCanScheduleLinks() {
        if (!scheduledLinks) {
            throw new CapabilityDeniedException(
                    CapabilityFailure.LINK_SCHEDULE_REJECTED,
                    "Current plan tier does not allow link scheduling.");
        }
    }

    public void ensureCanRemoveBranding() {
        if (!removeBranding) {
            throw new CapabilityDeniedException(
                    CapabilityFailure.BRANDING_HIDE_REJECTED,
                    "Current plan tier does not allow hiding branding.");
        }
    }

    public void ensureCanSelectPremiumTemplate() {
        if (!premiumTemplates) {
            throw new CapabilityDeniedException(
                    CapabilityFailure.TEMPLATE_SELECTION_REJECTED,
                    "Current plan tier does not allow premium templates.");
        }
    }
}
