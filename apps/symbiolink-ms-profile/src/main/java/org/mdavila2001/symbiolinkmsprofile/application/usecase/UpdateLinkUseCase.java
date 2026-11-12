package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateLinkUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;

    public UpdateLinkUseCase(ProfileRepository profileRepository, LinkRepository linkRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional
    public LinkView execute(UpdateLinkCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }

        LinkId linkId = new LinkId(command.linkId());
        ProfileLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!link.profileId().equals(profile.id())) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }

        LinkTitle newTitle = command.title().map(LinkTitle::of).orElse(link.title());
        LinkUrl newUrl = command.targetUrl().map(LinkUrl::of).orElse(link.url());
        link.update(newTitle, command.subtitle(), newUrl);

        linkRepository.save(link);
        return LinkView.fromDomain(link);
    }
}
