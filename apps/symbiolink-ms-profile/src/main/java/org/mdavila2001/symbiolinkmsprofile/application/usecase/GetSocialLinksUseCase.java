package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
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
public class GetSocialLinksUseCase {

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository contentBlockRepository;
    private final SocialLinksCodec socialLinksCodec;
    private final Optional<LinkSourceRepository> linkSourceRepository;

    @Autowired
    public GetSocialLinksUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository contentBlockRepository,
            SocialLinksCodec socialLinksCodec,
            LinkSourceRepository linkSourceRepository) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.contentBlockRepository = Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null");
        this.socialLinksCodec = Objects.requireNonNull(socialLinksCodec, "socialLinksCodec must not be null");
        this.linkSourceRepository = Optional.of(Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null"));
    }

    public GetSocialLinksUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository contentBlockRepository,
            SocialLinksCodec socialLinksCodec) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.contentBlockRepository = Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null");
        this.socialLinksCodec = Objects.requireNonNull(socialLinksCodec, "socialLinksCodec must not be null");
        this.linkSourceRepository = Optional.empty();
    }

    @Transactional(readOnly = true)
    public List<SocialLinkView> execute(UUID accountIdRaw, UUID profileIdRaw) {
        Profile profile = profileRepository.findByIdAndAccountId(
                        new ProfileId(profileIdRaw), new AccountId(accountIdRaw))
                .orElseThrow(ProfileAccessDeniedException::new);
        return readForProfile(profile.id());
    }

    public List<SocialLinkView> readForProfile(ProfileId profileId) {
        List<SocialLink> links = contentBlockRepository.findByProfileIdAndType(profileId, BlockType.SOCIALS_GROUP)
                .stream()
                .filter(ContentBlock::isActive)
                .findFirst()
                .map(block -> socialLinksCodec.deserialize(block.configuration()))
                .orElseGet(List::of);
        if (links.isEmpty()) {
            return List.of();
        }
        Map<String, LinkSource> catalog = loadCatalogMap();
        return links.stream()
                .map(link -> SocialLinkView.fromDomain(link, catalog.get(link.sourceCode().value())))
                .toList();
    }

    private Map<String, LinkSource> loadCatalogMap() {
        return linkSourceRepository
                .map(repo -> repo.findAllOrdered().stream()
                        .collect(Collectors.toMap(s -> s.code().value(), Function.identity(), (a, b) -> a)))
                .orElseGet(Map::of);
    }
}
