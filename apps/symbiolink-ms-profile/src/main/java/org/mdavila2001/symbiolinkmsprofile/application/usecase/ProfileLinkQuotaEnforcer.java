package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.stereotype.Component;

@Component
public class ProfileLinkQuotaEnforcer {

    private static final long UNKNOWN_FALLBACK_VERSION = 1L;

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final TemplatePolicyRepository templatePolicyRepository;

    public ProfileLinkQuotaEnforcer(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            TemplatePolicyRepository templatePolicyRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.templatePolicyRepository = templatePolicyRepository;
    }

    public void enforce(AccountId accountId, int maxActiveLinks) {
        enforce(new Entitlements(accountId, Entitlements.BASIC_MAX_PROFILES, maxActiveLinks));
    }

    public void enforce(Entitlements entitlements) {
        List<Profile> profiles = profileRepository.findByAccountId(entitlements.accountId());
        for (Profile profile : profiles) {
            enforceProfileCustomization(profile, entitlements);
            enforceProfileSchedules(profile.id(), entitlements);
            enforceProfileLinksQuota(profile.id(), entitlements.maxActiveLinks());
        }
    }

    private void enforceProfileCustomization(Profile profile, Entitlements entitlements) {
        boolean previousBranding = profile.isHideBranding();
        String previousTheme = profile.themeId();
        TemplatePolicy policy =
                templatePolicyRepository.findByThemeId(profile.themeId())
                        .orElseGet(() -> fallbackPolicyFor(profile.themeId()));
        profile.enforceEntitlements(entitlements, policy);
        if (previousBranding != profile.isHideBranding() || !previousTheme.equals(profile.themeId())) {
            profileRepository.save(profile);
        }
    }

    private static TemplatePolicy fallbackPolicyFor(String themeId) {
        if (Profile.DEFAULT_THEME_ID.equals(themeId)) {
            return TemplatePolicy.defaultFallback();
        }
        return new TemplatePolicy(themeId, true, true, UNKNOWN_FALLBACK_VERSION);
    }

    private void enforceProfileSchedules(ProfileId profileId, Entitlements entitlements) {
        if (entitlements.scheduledLinks()) {
            return;
        }
        List<ProfileLink> allLinks = linkRepository.findByProfileId(profileId);
        for (ProfileLink link : allLinks) {
            if (link.hasSchedule()) {
                link.clearSchedule();
                linkRepository.save(link);
            }
        }
    }

    private void enforceProfileLinksQuota(ProfileId profileId, int maxActiveLinks) {
        if (maxActiveLinks == Entitlements.UNLIMITED_LINKS) {
            return;
        }
        List<ProfileLink> activeLinks = linkRepository.findActiveByProfileId(profileId);
        for (int i = maxActiveLinks; i < activeLinks.size(); i++) {
            ProfileLink excess = activeLinks.get(i);
            excess.deactivate();
            linkRepository.save(excess);
        }
    }
}
