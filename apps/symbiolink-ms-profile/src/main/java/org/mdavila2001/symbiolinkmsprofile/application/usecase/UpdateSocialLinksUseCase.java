package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateSocialLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateSocialLinksUseCase {

    private static final int DEFAULT_SORT_ORDER = 0;

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository contentBlockRepository;
    private final SocialLinksCodec socialLinksCodec;
    private final LinkSourceRepository linkSourceRepository;

    @Autowired
    public UpdateSocialLinksUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository contentBlockRepository,
            SocialLinksCodec socialLinksCodec,
            LinkSourceRepository linkSourceRepository) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.contentBlockRepository = Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null");
        this.socialLinksCodec = Objects.requireNonNull(socialLinksCodec, "socialLinksCodec must not be null");
        this.linkSourceRepository = Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null");
    }

    @Transactional
    public List<SocialLinkView> execute(
            UUID accountIdRaw, UUID profileIdRaw, UpdateSocialLinksCommand command) {
        Profile profile = profileRepository.findByIdAndAccountIdForUpdate(
                        new ProfileId(profileIdRaw), new AccountId(accountIdRaw))
                .orElseThrow(ProfileAccessDeniedException::new);
        List<ContentBlock> existing = contentBlockRepository.findByProfileIdAndType(
                profile.id(), BlockType.SOCIALS_GROUP);
        SocialIdPool idPool = indexExistingIds(existing);
        List<SocialLink> validated = parseAndValidate(profile.id(), command, idPool);
        Map<String, LinkSource> resolvedSources = validateActiveCatalogSources(validated);
        replaceSocialGroupBlock(profile.id(), existing, validated);
        return validated.stream()
                .map(link -> SocialLinkView.fromDomain(link, resolvedSources.get(link.sourceCode().value())))
                .toList();
    }

    private Map<String, LinkSource> validateActiveCatalogSources(List<SocialLink> links) {
        Map<String, LinkSource> resolved = new HashMap<>();
        for (SocialLink link : links) {
            LinkSourceCode code = link.sourceCode();
            resolved.computeIfAbsent(code.value(), unused -> requireActiveSource(code));
        }
        return resolved;
    }

    private LinkSource requireActiveSource(LinkSourceCode code) {
        return linkSourceRepository.findByCode(code)
                .filter(LinkSource::active)
                .orElseThrow(() -> new InvalidSocialLinkException(
                        "Unsupported or inactive link source: " + code.value()));
    }

    /**
     * Ids this profile already stores ({@code own}), those same ids grouped by platform and URL
     * ({@code byContent}) so an unchanged link keeps its id, and the ids already given out in this update.
     */
    private record SocialIdPool(Map<String, Deque<UUID>> byContent, Set<UUID> own, Set<UUID> taken) {
    }

    private SocialIdPool indexExistingIds(List<ContentBlock> existing) {
        SocialIdPool pool = new SocialIdPool(new HashMap<>(), new HashSet<>(), new HashSet<>());
        for (ContentBlock block : existing) {
            for (SocialLink prior : socialLinksCodec.deserialize(block.configuration())) {
                String key = prior.sourceCode().value() + "|" + prior.url();
                pool.byContent().computeIfAbsent(key, unused -> new ArrayDeque<>()).addLast(prior.id());
                pool.own().add(prior.id());
            }
        }
        return pool;
    }

    private List<SocialLink> parseAndValidate(
            ProfileId profileId, UpdateSocialLinksCommand command, SocialIdPool pool) {
        if (command == null) {
            throw new InvalidSocialLinkException("Social links payload is required.");
        }
        List<SocialLink> parsed = command.items().stream()
                .map(item -> toDomainLink(profileId, item, pool))
                .toList();
        return SocialLink.validateCollection(parsed);
    }

    private SocialLink toDomainLink(
            ProfileId profileId, UpdateSocialLinksCommand.SocialLinkItem item, SocialIdPool pool) {
        if (item == null) {
            throw new InvalidSocialLinkException("Social link entry must not be null.");
        }
        SocialLink draft = SocialLink.of(null, item.platform(), item.url());
        UUID id = chooseId(profileId, item.id(), draft, pool);
        return new SocialLink(id, draft.sourceCode(), draft.url());
    }

    /**
     * The public /go/{id} redirect resolves a social link by id alone, so an id must belong to exactly one
     * profile. A client id is honoured only when this profile already stores it and no other profile does;
     * any other id (forged, copied from another profile, or unknown) is replaced by a fresh random one.
     */
    private UUID chooseId(ProfileId profileId, UUID requested, SocialLink draft, SocialIdPool pool) {
        UUID candidate = requested != null && pool.own().contains(requested)
                ? requested
                : reusableId(draft, pool);
        UUID chosen = isStoredByAnotherProfile(profileId, candidate, pool) ? UUID.randomUUID() : candidate;
        if (!pool.taken().add(chosen)) {
            throw new InvalidSocialLinkException("Duplicate social link id.");
        }
        return chosen;
    }

    private static UUID reusableId(SocialLink draft, SocialIdPool pool) {
        Deque<UUID> candidates = pool.byContent().get(draft.sourceCode().value() + "|" + draft.url());
        while (candidates != null && !candidates.isEmpty()) {
            UUID candidate = candidates.removeFirst();
            if (!pool.taken().contains(candidate)) {
                return candidate;
            }
        }
        return draft.id();
    }

    private boolean isStoredByAnotherProfile(ProfileId profileId, UUID id, SocialIdPool pool) {
        return pool.own().contains(id)
                && contentBlockRepository.findSocialGroupsContaining(id).stream()
                        .anyMatch(block -> !block.profileId().equals(profileId));
    }

    private void replaceSocialGroupBlock(
            ProfileId profileId, List<ContentBlock> existing, List<SocialLink> validated) {
        if (validated.isEmpty()) {
            existing.forEach(block -> contentBlockRepository.delete(block.id()));
            return;
        }
        BlockId targetId = existing.isEmpty() ? BlockId.newId() : existing.getFirst().id();
        deleteExtraBlocks(existing, targetId);
        String json = socialLinksCodec.serialize(validated);
        LeafContentBlock updated = new LeafContentBlock(
                targetId,
                profileId,
                Optional.empty(),
                BlockType.SOCIALS_GROUP,
                DEFAULT_SORT_ORDER,
                true,
                json);
        contentBlockRepository.save(updated);
    }

    private void deleteExtraBlocks(List<ContentBlock> existing, BlockId retainedId) {
        for (ContentBlock block : existing) {
            if (!block.id().equals(retainedId)) {
                contentBlockRepository.delete(block.id());
            }
        }
    }
}
