package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Component;

@Component
public class ProfileLinkQuotaEnforcer {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;

    public ProfileLinkQuotaEnforcer(ProfileRepository profileRepository, LinkRepository linkRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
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
        profile.enforceEntitlements(entitlements);
        if (previousBranding != profile.isHideBranding() || !previousTheme.equals(profile.themeId())) {
            profileRepository.save(profile);
        }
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
