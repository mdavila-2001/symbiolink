package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class PublicProfileSupplementReader {

    private final GetSocialLinksUseCase getSocialLinksUseCase;
    private final Optional<ContentBlockRepository> contentBlockRepository;

    @Autowired
    public PublicProfileSupplementReader(
            GetSocialLinksUseCase getSocialLinksUseCase,
            ContentBlockRepository contentBlockRepository) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.contentBlockRepository = Optional.of(Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null"));
    }

    PublicProfileSupplementReader(GetSocialLinksUseCase getSocialLinksUseCase) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.contentBlockRepository = Optional.empty();
    }

    public List<SocialLinkView> readSocialLinks(ProfileId profileId) {
        return getSocialLinksUseCase.readForProfile(profileId);
    }

    public List<BlockView> readPublicBlocks(ProfileId profileId) {
        return contentBlockRepository
                .map(repo -> repo.findByProfileId(profileId).stream()
                        .filter(ContentBlock::isActive)
                        .filter(block -> block.type().isCustomContent())
                        .sorted(Comparator.comparingInt(ContentBlock::sortOrder))
                        .map(BlockView::fromDomain)
                        .toList())
                .orElseGet(List::of);
    }
}
