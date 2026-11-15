package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ScheduleLinkCommand;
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
public class ScheduleLinkUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final EntitlementsRepository entitlementsRepository;

    public ScheduleLinkUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            EntitlementsRepository entitlementsRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.entitlementsRepository = entitlementsRepository;
    }

    @Transactional
    public LinkView execute(ScheduleLinkCommand command) {
        Profile profile = requireOwnedProfile(command);
        ProfileLink link = requireOwnedLink(command, profile.id());

        Entitlements entitlements = entitlementsRepository
                .findForUpdate(new AccountId(command.accountId()))
                .orElseThrow(EntitlementsNotReadyException::new);
        entitlements.ensureCanScheduleLinks();

        link.schedule(command.scheduleStart(), command.scheduleEnd());
        linkRepository.save(link);
        return LinkView.fromDomain(link);
    }

    private Profile requireOwnedProfile(ScheduleLinkCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        return profileRepository.findByIdAndAccountId(profileId, accountId)
                .orElseThrow(() -> new ProfileAccessDeniedException(
                        command.accountId(), command.profileId()));
    }

    private ProfileLink requireOwnedLink(ScheduleLinkCommand command, ProfileId profileId) {
        LinkId linkId = new LinkId(command.linkId());
        ProfileLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new ProfileAccessDeniedException(
                        command.accountId(), command.profileId()));
        if (!link.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }
        return link;
    }
}
