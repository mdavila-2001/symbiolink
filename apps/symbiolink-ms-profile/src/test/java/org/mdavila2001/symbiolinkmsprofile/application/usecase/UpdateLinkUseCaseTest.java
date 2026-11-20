package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class UpdateLinkUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private UpdateLinkUseCase useCase;

    private UUID accountIdRaw;
    private UUID profileIdRaw;
    private UUID linkIdRaw;
    private AccountId accountId;
    private ProfileId profileId;
    private LinkId linkId;
    private Profile profile;
    private ProfileLink link;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        useCase = new UpdateLinkUseCase(profileRepository, linkRepository);

        accountIdRaw = UUID.randomUUID();
        profileIdRaw = UUID.randomUUID();
        linkIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
        profileId = new ProfileId(profileIdRaw);
        linkId = new LinkId(linkIdRaw);

        profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));
        link = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("Initial Title"),
                Optional.empty(),
                LinkUrl.of("https://initial.com"),
                Optional.empty(),
                0,
                true);
    }

    @Test
    void updatesLinkSuccessfullyWhenOwner() {
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));

        UpdateLinkCommand command = new UpdateLinkCommand(
                accountIdRaw,
                profileIdRaw,
                linkIdRaw,
                Optional.of("New Title"),
                Optional.of("New Subtitle"),
                Optional.of("https://updated.com"));

        LinkView result = useCase.execute(command);

        assertThat(result.title()).isEqualTo("New Title");
        assertThat(result.targetUrl()).isEqualTo("https://updated.com");
        verify(linkRepository).save(link);
    }

    @Test
    void rejectsUpdateWhenLinkBelongsToAnotherProfile() {
        ProfileId otherProfileId = new ProfileId(UUID.randomUUID());
        ProfileLink alienLink = new ProfileLink(
                linkId,
                otherProfileId,
                LinkTitle.of("Alien Title"),
                Optional.empty(),
                LinkUrl.of("https://alien.com"),
                Optional.empty(),
                0,
                true);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(alienLink));

        UpdateLinkCommand command = new UpdateLinkCommand(
                accountIdRaw,
                profileIdRaw,
                linkIdRaw,
                Optional.of("Malicious Title"),
                Optional.empty(),
                Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).save(alienLink);
    }

    @Test
    void rejectsUpdateWhenAccountDoesNotOwnProfile() {
        UUID attackerAccountIdRaw = UUID.randomUUID();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));

        UpdateLinkCommand command = new UpdateLinkCommand(
                attackerAccountIdRaw,
                profileIdRaw,
                linkIdRaw,
                Optional.of("Title"),
                Optional.empty(),
                Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void preservesExistingSubtitleWhenPatchOmitsSubtitle() {
        ProfileLink linkWithSubtitle = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("Initial Title"),
                Optional.of("Original Subtitle"),
                LinkUrl.of("https://initial.com"),
                Optional.empty(),
                0,
                true);
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(linkWithSubtitle));

        UpdateLinkCommand partialPatch = new UpdateLinkCommand(
                accountIdRaw,
                profileIdRaw,
                linkIdRaw,
                Optional.of("Updated Title"),
                Optional.empty(),
                Optional.empty());

        LinkView result = useCase.execute(partialPatch);

        assertThat(result.title()).isEqualTo("Updated Title");
        assertThat(result.subtitle()).isEqualTo("Original Subtitle");
        assertThat(linkWithSubtitle.subtitle()).contains("Original Subtitle");
        verify(linkRepository).save(linkWithSubtitle);
    }

    @Test
    void updatesAndClearsSubtitleWhenExplicitlyProvidedInPatch() {
        ProfileLink linkWithSubtitle = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("Initial Title"),
                Optional.of("Original Subtitle"),
                LinkUrl.of("https://initial.com"),
                Optional.empty(),
                0,
                true);
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(linkWithSubtitle));

        LinkView cleared = useCase.execute(new UpdateLinkCommand(
                accountIdRaw, profileIdRaw, linkIdRaw, Optional.empty(), Optional.of(""), Optional.empty()));
        assertThat(cleared.subtitle()).isNull();
        assertThat(linkWithSubtitle.subtitle()).isEmpty();

        LinkView updated = useCase.execute(new UpdateLinkCommand(
                accountIdRaw, profileIdRaw, linkIdRaw, Optional.empty(), Optional.of("Nuevo"), Optional.empty()));
        assertThat(updated.subtitle()).isEqualTo("Nuevo");
        assertThat(linkWithSubtitle.subtitle()).contains("Nuevo");
    }

    @Test
    void updatesAndClearsCatalogSourceMetadata() {
        LinkSourceRepository sourceRepository = mock(LinkSourceRepository.class);
        UpdateLinkUseCase catalogUseCase = new UpdateLinkUseCase(profileRepository, linkRepository, sourceRepository);
        LinkSource spotify = LinkSource.create(
                LinkSourceCode.of("spotify"),
                "Spotify",
                LinkSourceCategory.MUSIC,
                "spotify",
                Optional.empty(),
                "https://open.spotify.com/",
                "https://open.spotify.com/artist/a",
                Optional.of("#1DB954"),
                40,
                java.time.Instant.now());

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));
        when(sourceRepository.findByCode(LinkSourceCode.of("spotify"))).thenReturn(Optional.of(spotify));

        LinkView assigned = catalogUseCase.execute(new UpdateLinkCommand(
                accountIdRaw, profileIdRaw, linkIdRaw,
                Optional.empty(), Optional.empty(), Optional.empty(),
                Optional.of("spotify"), Optional.empty()));
        assertThat(assigned.sourceCode()).isEqualTo("spotify");
        assertThat(assigned.iconKey()).isEqualTo("spotify");

        LinkView cleared = catalogUseCase.execute(new UpdateLinkCommand(
                accountIdRaw, profileIdRaw, linkIdRaw,
                Optional.empty(), Optional.empty(), Optional.empty(),
                Optional.of(""), Optional.empty()));
        assertThat(cleared.sourceCode()).isNull();
        assertThat(cleared.iconKey()).isNull();
    }
}
