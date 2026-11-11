package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncEntitlementsUseCase {

    private final EntitlementsRepository entitlementsRepository;
    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;

    public SyncEntitlementsUseCase(
            EntitlementsRepository entitlementsRepository,
            ProfileRepository profileRepository,
            LinkRepository linkRepository) {
        this.entitlementsRepository = entitlementsRepository;
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional
    public void execute(UUID accountIdRaw, int maxProfiles, int maxActiveLinks) {
        AccountId accountId = new AccountId(accountIdRaw);
        Entitlements entitlements = new Entitlements(accountId, maxProfiles, maxActiveLinks);
        entitlementsRepository.save(entitlements);

        if (maxActiveLinks != Entitlements.UNLIMITED_LINKS) {
            List<Profile> profiles = profileRepository.findByAccountId(accountId);
            for (Profile p : profiles) {
                enforceProfileLinksQuota(p.id(), maxActiveLinks);
            }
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
