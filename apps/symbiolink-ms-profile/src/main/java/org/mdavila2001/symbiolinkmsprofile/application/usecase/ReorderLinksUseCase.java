package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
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
        validateOwnership(new AccountId(command.accountId()), profileId);
        validateRequestedIdsPresent(command.linkIds());

        List<ProfileLink> existingLinks = linkRepository.findByProfileId(profileId);
        validateLinkIdsMatch(existingLinks, command.linkIds(), command);

        applyNewOrder(command.linkIds(), existingLinks);
    }

    private void validateRequestedIdsPresent(List<UUID> requestedIds) {
        if (requestedIds == null || requestedIds.isEmpty() || requestedIds.stream().anyMatch(Objects::isNull)) {
            throw new InvalidLinkException("Reorder request must include a non-empty list of link IDs");
        }
    }

    private void validateOwnership(AccountId accountId, ProfileId profileId) {
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountId.value(), profileId.value()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountId.value(), profileId.value());
        }
    }

    private void validateLinkIdsMatch(
            List<ProfileLink> existingLinks,
            List<UUID> requestedIds,
            ReorderLinksCommand command) {
        Set<UUID> existingSet = existingLinks.stream()
                .map(link -> link.id().value())
                .collect(Collectors.toSet());
        Set<UUID> requestedSet = new HashSet<>(requestedIds);
        if (!existingSet.containsAll(requestedSet)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }
        if (requestedIds.size() != requestedSet.size() || !requestedSet.containsAll(existingSet)) {
            throw new InvalidLinkException("Reorder request must include every existing profile link exactly once");
        }
    }

    private void applyNewOrder(List<UUID> requestedIds, List<ProfileLink> existingLinks) {
        Map<UUID, ProfileLink> linkMap = existingLinks.stream()
                .collect(Collectors.toMap(link -> link.id().value(), link -> link));
        for (int i = 0; i < requestedIds.size(); i++) {
            ProfileLink link = linkMap.get(requestedIds.get(i));
            link.reorder(i);
            linkRepository.save(link);
        }
    }
}
