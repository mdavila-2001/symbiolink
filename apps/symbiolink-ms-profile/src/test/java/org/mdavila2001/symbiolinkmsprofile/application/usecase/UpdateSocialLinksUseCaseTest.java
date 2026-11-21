package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateSocialLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class UpdateSocialLinksUseCaseTest {

    private ProfileRepository profileRepository;
    private ContentBlockRepository blockRepository;
    private SocialLinksCodec codec;
    private LinkSourceRepository sourceRepository;
    private UpdateSocialLinksUseCase useCase;
    private UUID accountId;
    private UUID profileId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        blockRepository = mock(ContentBlockRepository.class);
        codec = mock(SocialLinksCodec.class);
        sourceRepository = mock(LinkSourceRepository.class);
        useCase = new UpdateSocialLinksUseCase(profileRepository, blockRepository, codec, sourceRepository);

        accountId = UUID.randomUUID();
        profileId = UUID.randomUUID();
        Profile profile = Profile.restore(new ProfileId(profileId), new AccountId(accountId), new DisplayName("Alice"));
        when(profileRepository.findByIdAndAccountIdForUpdate(new ProfileId(profileId), new AccountId(accountId)))
                .thenReturn(Optional.of(profile));
        when(blockRepository.findByProfileIdAndType(any(), any())).thenReturn(List.of());
    }

    @Test
    void validatesAgainstActiveCatalogAndReturnsEnrichedViews() {
        LinkSource portfolio = LinkSource.create(
                LinkSourceCode.of("portfolio"),
                "Portafolio",
                LinkSourceCategory.PORTFOLIO,
                "briefcase",
                Optional.empty(),
                "https://",
                "https://alice.dev",
                Optional.of("#0F766E"),
                30,
                Instant.now());
        when(sourceRepository.findByCode(LinkSourceCode.of("portfolio"))).thenReturn(Optional.of(portfolio));
        when(codec.serialize(any())).thenReturn("{\"socialLinks\":[]}");

        List<SocialLinkView> result = useCase.execute(
                accountId,
                profileId,
                new UpdateSocialLinksCommand(List.of(
                        new UpdateSocialLinksCommand.SocialLinkItem("portfolio", "https://alice.dev"))));

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().sourceCode()).isEqualTo("portfolio");
        assertThat(result.getFirst().iconKey()).isEqualTo("briefcase");
        assertThat(result.getFirst().sourceName()).isEqualTo("Portafolio");
    }

    @Test
    void rejectsUnknownOrInactiveCatalogSources() {
        LinkSource inactive = new LinkSource(
                UUID.randomUUID(),
                LinkSourceCode.of("old_site"),
                "Old",
                LinkSourceCategory.OTHER,
                "globe",
                Optional.empty(),
                "https://",
                "https://old.dev",
                Optional.empty(),
                false,
                1,
                Instant.now(),
                Instant.now());
        when(sourceRepository.findByCode(LinkSourceCode.of("old_site"))).thenReturn(Optional.of(inactive));
        when(sourceRepository.findByCode(LinkSourceCode.of("missing"))).thenReturn(Optional.empty());

        UpdateSocialLinksCommand inactiveCmd = new UpdateSocialLinksCommand(
                List.of(new UpdateSocialLinksCommand.SocialLinkItem("old_site", "https://old.dev")));
        UpdateSocialLinksCommand missingCmd = new UpdateSocialLinksCommand(
                List.of(new UpdateSocialLinksCommand.SocialLinkItem("missing", "https://missing.dev")));

        assertThatThrownBy(() -> useCase.execute(accountId, profileId, inactiveCmd))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> useCase.execute(accountId, profileId, missingCmd))
                .isInstanceOf(InvalidSocialLinkException.class);
    }

    @Test
    void preservesExistingSocialLinkIdsAndExposesGoRedirectSlug() {
        UUID existingId = UUID.randomUUID();
        storeSocialLinks(profileId, existingId);
        LinkSource github = LinkSource.create(
                LinkSourceCode.of("github"),
                "GitHub",
                LinkSourceCategory.DEV,
                "github",
                Optional.empty(),
                "https://github.com/",
                "https://github.com/alice",
                Optional.of("#181717"),
                20,
                Instant.now());
        when(sourceRepository.findByCode(LinkSourceCode.of("github"))).thenReturn(Optional.of(github));
        when(codec.serialize(any())).thenReturn("{\"socialLinks\":[]}");

        List<SocialLinkView> result = useCase.execute(
                accountId,
                profileId,
                new UpdateSocialLinksCommand(List.of(
                        new UpdateSocialLinksCommand.SocialLinkItem(
                                existingId, "github", "https://github.com/alice"))));

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().id()).isEqualTo(existingId);
        assertThat(result.getFirst().redirectSlug()).isEqualTo("/go/" + existingId);
    }

    @Test
    void ignoresAnIdThatTheProfileDoesNotStore() {
        UUID forgedId = UUID.randomUUID();
        allowGithub();

        List<SocialLinkView> result = saveGithub(forgedId);

        assertThat(result.getFirst().id()).isNotEqualTo(forgedId);
    }

    @Test
    void replacesAnIdCopiedFromAnotherProfile() {
        UUID stolenId = UUID.randomUUID();
        UUID victimProfile = UUID.randomUUID();
        storeSocialLinks(profileId, stolenId);
        when(blockRepository.findSocialGroupsContaining(stolenId))
                .thenReturn(List.of(socialBlock(victimProfile), socialBlock(profileId)));
        allowGithub();

        List<SocialLinkView> result = saveGithub(stolenId);

        assertThat(result.getFirst().id()).isNotEqualTo(stolenId);
    }

    @Test
    void rejectsTheSameStoredIdTwice() {
        UUID storedId = UUID.randomUUID();
        storeSocialLinks(profileId, storedId);
        allowGithub();
        UpdateSocialLinksCommand twice = new UpdateSocialLinksCommand(List.of(
                new UpdateSocialLinksCommand.SocialLinkItem(storedId, "github", "https://github.com/alice"),
                new UpdateSocialLinksCommand.SocialLinkItem(storedId, "github", "https://github.com/bob")));

        assertThatThrownBy(() -> useCase.execute(accountId, profileId, twice))
                .isInstanceOf(InvalidSocialLinkException.class);
    }

    private List<SocialLinkView> saveGithub(UUID requestedId) {
        return useCase.execute(
                accountId,
                profileId,
                new UpdateSocialLinksCommand(List.of(
                        new UpdateSocialLinksCommand.SocialLinkItem(
                                requestedId, "github", "https://github.com/alice"))));
    }

    private void allowGithub() {
        LinkSource github = LinkSource.create(
                LinkSourceCode.of("github"), "GitHub", LinkSourceCategory.DEV, "github", Optional.empty(),
                "https://github.com/", "https://github.com/alice", Optional.of("#181717"), 20, Instant.now());
        when(sourceRepository.findByCode(LinkSourceCode.of("github"))).thenReturn(Optional.of(github));
        when(codec.serialize(any())).thenReturn("{\"socialLinks\":[]}");
    }

    private void storeSocialLinks(UUID owner, UUID socialId) {
        ContentBlock block = socialBlock(owner);
        when(blockRepository.findByProfileIdAndType(any(), any())).thenReturn(List.of(block));
        when(codec.deserialize(block.configuration()))
                .thenReturn(List.of(SocialLink.of(socialId, "github", "https://github.com/alice")));
        when(blockRepository.findSocialGroupsContaining(socialId)).thenReturn(List.of(block));
    }

    private static ContentBlock socialBlock(UUID owner) {
        return new LeafContentBlock(
                BlockId.newId(), new ProfileId(owner), Optional.empty(), BlockType.SOCIALS_GROUP, 0, true,
                "{\"socialLinks\":[]}" + owner);
    }
}
