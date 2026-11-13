package org.mdavila2001.symbiolinkmsprofile.application.usecase;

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
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class DeleteLinkUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private DeleteLinkUseCase useCase;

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
        useCase = new DeleteLinkUseCase(profileRepository, linkRepository);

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
    void deletesLinkSuccessfullyWhenOwner() {
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));

        useCase.execute(accountIdRaw, profileIdRaw, linkIdRaw);

        verify(linkRepository).delete(linkId);
    }

    @Test
    void rejectsDeletionWhenLinkBelongsToAnotherProfile() {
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

        assertThatThrownBy(() -> useCase.execute(accountIdRaw, profileIdRaw, linkIdRaw))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).delete(any());
    }

    @Test
    void rejectsDeletionWhenAccountDoesNotOwnProfile() {
        UUID attackerAccountIdRaw = UUID.randomUUID();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));

        assertThatThrownBy(() -> useCase.execute(attackerAccountIdRaw, profileIdRaw, linkIdRaw))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).delete(any());
    }
}
