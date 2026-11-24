package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.port.CustomTemplateTokensCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class PublicProfileSupplementReader {

    public record ActiveCustomTemplateTokens(UUID id, Map<String, Object> tokens) {
    }

    private final GetSocialLinksUseCase getSocialLinksUseCase;
    private final Optional<ContentBlockRepository> contentBlockRepository;
    private final Optional<CustomTemplateRepository> customTemplateRepository;
    private final Optional<CustomTemplateTokensCodec> customTemplateTokensCodec;

    @Autowired
    public PublicProfileSupplementReader(
            GetSocialLinksUseCase getSocialLinksUseCase,
            ContentBlockRepository contentBlockRepository,
            CustomTemplateRepository customTemplateRepository,
            CustomTemplateTokensCodec customTemplateTokensCodec) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.contentBlockRepository = Optional.of(Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null"));
        this.customTemplateRepository = Optional.of(Objects.requireNonNull(
                customTemplateRepository, "customTemplateRepository must not be null"));
        this.customTemplateTokensCodec = Optional.of(Objects.requireNonNull(
                customTemplateTokensCodec, "customTemplateTokensCodec must not be null"));
    }

    public PublicProfileSupplementReader(
            GetSocialLinksUseCase getSocialLinksUseCase,
            ContentBlockRepository contentBlockRepository) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.contentBlockRepository = Optional.of(Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null"));
        this.customTemplateRepository = Optional.empty();
        this.customTemplateTokensCodec = Optional.empty();
    }

    PublicProfileSupplementReader(GetSocialLinksUseCase getSocialLinksUseCase) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.contentBlockRepository = Optional.empty();
        this.customTemplateRepository = Optional.empty();
        this.customTemplateTokensCodec = Optional.empty();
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

    public Optional<ActiveCustomTemplateTokens> readActiveCustomTemplate(Profile profile) {
        Optional<CustomTemplateId> templateIdOpt = profile.customTemplateId();
        if (templateIdOpt.isEmpty() || customTemplateRepository.isEmpty() || customTemplateTokensCodec.isEmpty()) {
            return Optional.empty();
        }
        return customTemplateRepository.orElseThrow()
                .findByIdAndAccountId(templateIdOpt.orElseThrow(), profile.accountId())
                .filter(CustomTemplate::isActive)
                .map(tpl -> new ActiveCustomTemplateTokens(
                        tpl.id().value(),
                        customTemplateTokensCodec.orElseThrow().toMap(tpl.tokensJson())));
    }
}
