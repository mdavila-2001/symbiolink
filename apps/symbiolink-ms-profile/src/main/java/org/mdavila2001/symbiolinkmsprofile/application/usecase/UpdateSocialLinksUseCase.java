package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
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
        Map<String, Deque<UUID>> existingIds = indexExistingIds(existing);
        List<SocialLink> validated = parseAndValidate(command, existingIds);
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

    private Map<String, Deque<UUID>> indexExistingIds(List<ContentBlock> existing) {
        Map<String, Deque<UUID>> indexed = new HashMap<>();
        for (ContentBlock block : existing) {
            for (SocialLink prior : socialLinksCodec.deserialize(block.configuration())) {
                String key = prior.sourceCode().value() + "|" + prior.url();
                indexed.computeIfAbsent(key, unused -> new ArrayDeque<>()).addLast(prior.id());
            }
        }
        return indexed;
    }

    private static List<SocialLink> parseAndValidate(
            UpdateSocialLinksCommand command, Map<String, Deque<UUID>> existingIds) {
        if (command == null) {
            throw new InvalidSocialLinkException("Social links payload is required.");
        }
        List<SocialLink> parsed = command.items().stream()
                .map(item -> toDomainLink(item, existingIds))
                .toList();
        return SocialLink.validateCollection(parsed);
    }

    private static SocialLink toDomainLink(
            UpdateSocialLinksCommand.SocialLinkItem item, Map<String, Deque<UUID>> existingIds) {
        if (item == null) {
            throw new InvalidSocialLinkException("Social link entry must not be null.");
        }
        SocialLink draft = SocialLink.of(item.id(), item.platform(), item.url());
        if (item.id() != null) {
            return draft;
        }
        String key = draft.sourceCode().value() + "|" + draft.url();
        Deque<UUID> matchingIds = existingIds.get(key);
        UUID reusedId = matchingIds != null && !matchingIds.isEmpty() ? matchingIds.removeFirst() : draft.id();
        return new SocialLink(reusedId, draft.sourceCode(), draft.url());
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
