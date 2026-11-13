package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListLinksUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;

    public ListLinksUseCase(ProfileRepository profileRepository, LinkRepository linkRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional(readOnly = true)
    public List<LinkView> execute(UUID accountIdRaw, UUID profileIdRaw) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileIdRaw);
        }

        return linkRepository.findByProfileId(profileId).stream()
                .map(LinkView::fromDomain)
                .toList();
    }
}
