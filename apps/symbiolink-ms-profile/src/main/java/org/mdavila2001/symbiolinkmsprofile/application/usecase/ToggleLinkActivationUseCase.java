package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ToggleLinkActivationUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final EntitlementsRepository entitlementsRepository;

    public ToggleLinkActivationUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            EntitlementsRepository entitlementsRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.entitlementsRepository = entitlementsRepository;
    }

    @Transactional
    public void activate(UUID accountIdRaw, UUID profileIdRaw, UUID linkIdRaw) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        validateOwnership(accountId, profileId);

        ProfileLink link = linkRepository.findById(new LinkId(linkIdRaw))
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        if (!link.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileIdRaw);
        }

        Entitlements entitlements = entitlementsRepository.findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);

        if (!link.isActive()) {
            long activeCount = linkRepository.countActiveByProfileId(profileId);
            entitlements.ensureCanActivateLink(activeCount);
            link.activate();
            linkRepository.save(link);
        }
    }

    @Transactional
    public void deactivate(UUID accountIdRaw, UUID profileIdRaw, UUID linkIdRaw) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        validateOwnership(accountId, profileId);

        ProfileLink link = linkRepository.findById(new LinkId(linkIdRaw))
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        if (!link.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileIdRaw);
        }

        if (link.isActive()) {
            link.deactivate();
            linkRepository.save(link);
        }
    }

    private void validateOwnership(AccountId accountId, ProfileId profileId) {
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountId.value(), profileId.value()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountId.value(), profileId.value());
        }
    }
}
