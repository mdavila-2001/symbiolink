package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.PublicProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetPublicProfileUseCase.ProfileNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetPublicProfileUseCase.ProfileSuspendedException;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter.JacksonCustomTemplateTokensCodecAdapter;

class GetPublicProfileUseCaseTest {

    @Test
    void returnsOnlyLinksInsideActiveScheduleWindowAndReflectsBranding() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetSocialLinksUseCase socialLinksUseCase = mock(GetSocialLinksUseCase.class);
        GetPublicProfileUseCase useCase =
                new GetPublicProfileUseCase(profileRepository, linkRepository, socialLinksUseCase);

        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile profile = Profile.restore(profileId, new AccountId(UUID.randomUUID()), new DisplayName("Alice"))
                .restoreLifecycle(Optional.of(Username.of("alice")), ProfileStatus.ACTIVE, 1L)
                .restoreCustomization(Optional.of("Bio"), Optional.empty(), "creator", true);

        Instant now = Instant.now();
        ProfileLink visibleNow = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("In Window"), Optional.empty(),
                LinkUrl.of("https://in.co"), Optional.empty(), 0, true,
                Optional.of(now.minus(1, ChronoUnit.HOURS)), Optional.of(now.plus(1, ChronoUnit.HOURS)));
        ProfileLink futureLink = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("Future"), Optional.empty(),
                LinkUrl.of("https://future.co"), Optional.empty(), 1, true,
                Optional.of(now.plus(1, ChronoUnit.DAYS)), Optional.empty());
        ProfileLink expiredLink = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("Expired"), Optional.empty(),
                LinkUrl.of("https://expired.co"), Optional.empty(), 2, true,
                Optional.empty(), Optional.of(now.minus(1, ChronoUnit.HOURS)));

        when(profileRepository.findByUsername(Username.of("alice"))).thenReturn(Optional.of(profile));
        when(linkRepository.findActiveByProfileId(profileId)).thenReturn(List.of(visibleNow, futureLink, expiredLink));
        when(socialLinksUseCase.readForProfile(profileId))
                .thenReturn(List.of(new SocialLinkView("github", "https://github.com/alice")));

        PublicProfileView result = useCase.execute("alice");

        assertThat(result.hideBranding()).isTrue();
        assertThat(result.themeId()).isEqualTo("creator");
        assertThat(result.links()).extracting("title").containsExactly("In Window");
        assertThat(result.socialLinks())
                .containsExactly(new SocialLinkView("github", "https://github.com/alice"));
    }

    @Test
    void throwsProfileSuspendedExceptionWithoutLoadingLinksWhenSuspended() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetSocialLinksUseCase socialLinksUseCase = mock(GetSocialLinksUseCase.class);
        GetPublicProfileUseCase useCase =
                new GetPublicProfileUseCase(profileRepository, linkRepository, socialLinksUseCase);

        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile suspended = Profile.restore(profileId, new AccountId(UUID.randomUUID()), new DisplayName("Secret Name"))
                .restoreLifecycle(Optional.of(Username.of("bob")), ProfileStatus.SUSPENDED, 1L)
                .restoreCustomization(Optional.of("Secret Bio"), Optional.empty(), "creator", true);

        when(profileRepository.findByUsername(Username.of("bob"))).thenReturn(Optional.of(suspended));

        assertThatThrownBy(() -> useCase.execute("bob"))
                .isInstanceOf(ProfileSuspendedException.class)
                .hasMessage("Perfil @bob no encontrado o no activo");
        verify(linkRepository, never()).findActiveByProfileId(profileId);
        verify(socialLinksUseCase, never()).readForProfile(profileId);
    }

    @Test
    void throwsProfileNotFoundWhenProfileIsPendingOrMissing() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetSocialLinksUseCase socialLinksUseCase = mock(GetSocialLinksUseCase.class);
        GetPublicProfileUseCase useCase =
                new GetPublicProfileUseCase(profileRepository, linkRepository, socialLinksUseCase);

        Profile pending = Profile.restore(new ProfileId(UUID.randomUUID()), new AccountId(UUID.randomUUID()), new DisplayName("Pend"))
                .restoreLifecycle(Optional.of(Username.of("pend")), ProfileStatus.PENDING, 0L);

        when(profileRepository.findByUsername(Username.of("pend"))).thenReturn(Optional.of(pending));
        when(profileRepository.findByUsername(Username.of("ghost"))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute("pend")).isInstanceOf(ProfileNotFoundException.class);
        assertThatThrownBy(() -> useCase.execute("ghost")).isInstanceOf(ProfileNotFoundException.class);
    }

    @Test
    void returnsOnlyActiveCustomBlocksOrderedBySortOrder() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetSocialLinksUseCase socialLinksUseCase = mock(GetSocialLinksUseCase.class);
        ContentBlockRepository blockRepository = mock(ContentBlockRepository.class);
        PublicProfileSupplementReader supplementReader =
                new PublicProfileSupplementReader(socialLinksUseCase, blockRepository);
        GetPublicProfileUseCase useCase =
                new GetPublicProfileUseCase(profileRepository, linkRepository, supplementReader);

        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile active = Profile.restore(profileId, new AccountId(UUID.randomUUID()), new DisplayName("Cara"))
                .restoreLifecycle(Optional.of(Username.of("cara")), ProfileStatus.ACTIVE, 1L);

        LeafContentBlock contact = new LeafContentBlock(
                BlockId.newId(), profileId, Optional.empty(), BlockType.CONTACT, 2, true,
                "{\"label\":\"Contacto\",\"email\":\"cara@symbiolink.io\"}");
        LeafContentBlock header = new LeafContentBlock(
                BlockId.newId(), profileId, Optional.empty(), BlockType.HEADER, 0, true,
                "{\"heading\":\"Destacado\"}");
        LeafContentBlock hidden = new LeafContentBlock(
                BlockId.newId(), profileId, Optional.empty(), BlockType.HEADER, 1, false,
                "{\"heading\":\"Oculto\"}");
        LeafContentBlock socials = new LeafContentBlock(
                BlockId.newId(), profileId, Optional.empty(), BlockType.SOCIALS_GROUP, 0, true, "[]");

        when(profileRepository.findByUsername(Username.of("cara"))).thenReturn(Optional.of(active));
        when(linkRepository.findActiveByProfileId(profileId)).thenReturn(List.of());
        when(socialLinksUseCase.readForProfile(profileId)).thenReturn(List.of());
        when(blockRepository.findByProfileId(profileId)).thenReturn(List.of(contact, header, hidden, socials));

        PublicProfileView view = useCase.execute("cara");

        assertThat(view.blocks()).extracting(BlockView::type).containsExactly("HEADER", "CONTACT");
    }

    @Test
    void projectsActiveCustomTemplateTokensIntoPublicProfileView() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetSocialLinksUseCase socialLinksUseCase = mock(GetSocialLinksUseCase.class);
        ContentBlockRepository blockRepository = mock(ContentBlockRepository.class);
        CustomTemplateRepository customRepo = mock(CustomTemplateRepository.class);
        var codec = new JacksonCustomTemplateTokensCodecAdapter(new ObjectMapper());
        PublicProfileSupplementReader supplementReader = new PublicProfileSupplementReader(
                socialLinksUseCase, blockRepository, customRepo, codec);
        GetPublicProfileUseCase useCase =
                new GetPublicProfileUseCase(profileRepository, linkRepository, supplementReader);

        AccountId accountId = new AccountId(UUID.randomUUID());
        CustomTemplate custom = CustomTemplate.create(
                accountId, "Sora Studio", "minimal",
                "{\"global\":{\"accentColor\":\"#38BDF8\"}}", Instant.now());
        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile active = Profile.restore(profileId, accountId, new DisplayName("Sora"))
                .restoreLifecycle(Optional.of(Username.of("sora")), ProfileStatus.ACTIVE, 1L);
        active.assignCustomTemplate(custom.id(), "minimal");

        when(profileRepository.findByUsername(Username.of("sora"))).thenReturn(Optional.of(active));
        when(linkRepository.findActiveByProfileId(profileId)).thenReturn(List.of());
        when(socialLinksUseCase.readForProfile(profileId)).thenReturn(List.of());
        when(blockRepository.findByProfileId(profileId)).thenReturn(List.of());
        when(customRepo.findByIdAndAccountId(custom.id(), accountId)).thenReturn(Optional.of(custom));

        PublicProfileView view = useCase.execute("sora");

        assertThat(view.customTemplateId()).isEqualTo(custom.id().value());
        assertThat(view.customTokens()).containsKey("global");
    }
}
