package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GetSocialLinksUseCase {

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository contentBlockRepository;
    private final SocialLinksCodec socialLinksCodec;

    public GetSocialLinksUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository contentBlockRepository,
            SocialLinksCodec socialLinksCodec) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.contentBlockRepository = Objects.requireNonNull(
                contentBlockRepository, "contentBlockRepository must not be null");
        this.socialLinksCodec = Objects.requireNonNull(socialLinksCodec, "socialLinksCodec must not be null");
    }

    @Transactional(readOnly = true)
    public List<SocialLinkView> execute(UUID accountIdRaw, UUID profileIdRaw) {
        Profile profile = profileRepository.findByIdAndAccountId(
                        new ProfileId(profileIdRaw), new AccountId(accountIdRaw))
                .orElseThrow(ProfileAccessDeniedException::new);
        return readForProfile(profile.id());
    }

    public List<SocialLinkView> readForProfile(ProfileId profileId) {
        List<ContentBlock> blocks = contentBlockRepository.findByProfileIdAndType(
                profileId, BlockType.SOCIALS_GROUP);
        return blocks.stream()
                .filter(ContentBlock::isActive)
                .findFirst()
                .map(block -> socialLinksCodec.deserialize(block.configuration()))
                .orElseGet(List::of)
                .stream()
                .map(SocialLinkView::fromDomain)
                .toList();
    }
}
