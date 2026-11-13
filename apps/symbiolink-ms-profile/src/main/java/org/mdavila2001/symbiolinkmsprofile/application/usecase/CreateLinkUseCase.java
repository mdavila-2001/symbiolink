package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateLinkUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final EntitlementsRepository entitlementsRepository;

    public CreateLinkUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            EntitlementsRepository entitlementsRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.entitlementsRepository = entitlementsRepository;
    }

    @Transactional
    public LinkView execute(CreateLinkCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }

        Entitlements entitlements = entitlementsRepository.findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);

        long activeCount = linkRepository.countActiveByProfileId(profileId);
        entitlements.ensureCanActivateLink(activeCount);

        LinkTitle title = LinkTitle.of(command.title());
        LinkUrl url = LinkUrl.of(command.targetUrl());
        int nextOrder = nextSortOrder(profileId);

        ProfileLink link = ProfileLink.create(profileId, title, command.subtitle(), url, nextOrder);
        linkRepository.save(link);
        return LinkView.fromDomain(link);
    }

    private int nextSortOrder(ProfileId profileId) {
        return linkRepository.findByProfileId(profileId).stream()
                .mapToInt(ProfileLink::sortOrder)
                .max()
                .orElse(-1) + 1;
    }
}
