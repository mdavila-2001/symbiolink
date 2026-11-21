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
        boolean advancedAnalytics,
        int maxCustomTemplates) {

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
        if (maxCustomTemplates != UNLIMITED_LINKS && maxCustomTemplates < 0) {
            throw new IllegalArgumentException("maxCustomTemplates must be -1 or >= 0");
        }
    }

    public Entitlements(
            AccountId accountId,
            String tier,
            int maxProfiles,
            int maxActiveLinks,
            boolean premiumTemplates,
            boolean removeBranding,
            boolean scheduledLinks,
            boolean advancedAnalytics) {
        this(
                accountId,
                tier,
                maxProfiles,
                maxActiveLinks,
                premiumTemplates,
                removeBranding,
                scheduledLinks,
                advancedAnalytics,
                0);
    }

    public Entitlements(AccountId accountId, int maxProfiles, int maxActiveLinks) {
        this(accountId, BASIC_TIER, maxProfiles, maxActiveLinks, false, false, false, false, 0);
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

    public void ensureCanUseCatalogTemplate(String normalizedThemeId, TemplatePolicy policy) {
        if (!premiumTemplates && !Profile.isFreeDefaultTheme(normalizedThemeId)) {
            throw new CapabilityDeniedException(
                    CapabilityFailure.TEMPLATE_SELECTION_REJECTED,
                    "El plan BASICO solo permite las 2 plantillas predeterminadas gratuitas (minimal y dark).");
        }
        if (policy.isPremium()) {
            ensureCanSelectPremiumTemplate();
        }
    }

    public void ensureCanCreateCustomTemplate(long currentActiveCustomTemplates) {
        if (maxCustomTemplates == UNLIMITED_LINKS) {
            return;
        }
        if (maxCustomTemplates <= 0 || currentActiveCustomTemplates >= maxCustomTemplates) {
            throw new CapabilityDeniedException(
                    CapabilityFailure.CUSTOM_TEMPLATE_QUOTA_REJECTED,
                    "Custom template quota reached for current plan tier (maxCustomTemplates="
                            + maxCustomTemplates + ").");
        }
    }
}
