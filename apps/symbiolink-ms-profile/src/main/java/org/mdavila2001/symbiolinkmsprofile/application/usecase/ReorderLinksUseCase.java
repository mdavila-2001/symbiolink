package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReorderLinksUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;

    public ReorderLinksUseCase(ProfileRepository profileRepository, LinkRepository linkRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional
    public void execute(ReorderLinksCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }

        List<UUID> linkIds = command.linkIds();
        for (int i = 0; i < linkIds.size(); i++) {
            UUID id = linkIds.get(i);
            ProfileLink link = linkRepository.findById(new LinkId(id))
                    .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
            link.reorder(i);
            linkRepository.save(link);
        }
    }
}
