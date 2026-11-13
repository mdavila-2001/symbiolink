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
        if (maxActiveLinks == Entitlements.UNLIMITED_LINKS) {
            return;
        }
        List<Profile> profiles = profileRepository.findByAccountId(accountId);
        for (Profile p : profiles) {
            enforceProfileLinksQuota(p.id(), maxActiveLinks);
        }
    }

    private void enforceProfileLinksQuota(ProfileId profileId, int maxActiveLinks) {
        List<ProfileLink> activeLinks = linkRepository.findActiveByProfileId(profileId);
        if (activeLinks.size() > maxActiveLinks) {
            for (int i = maxActiveLinks; i < activeLinks.size(); i++) {
                ProfileLink excess = activeLinks.get(i);
                excess.deactivate();
                linkRepository.save(excess);
            }
        }
    }
}
