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
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class ToggleLinkActivationUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private EntitlementsRepository entitlementsRepository;
    private ToggleLinkActivationUseCase useCase;

    private UUID accountIdRaw;
    private UUID profileIdRaw;
    private UUID linkIdRaw;
    private AccountId accountId;
    private ProfileId profileId;
    private LinkId linkId;
    private Profile profile;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        useCase = new ToggleLinkActivationUseCase(profileRepository, linkRepository, entitlementsRepository);

        accountIdRaw = UUID.randomUUID();
        profileIdRaw = UUID.randomUUID();
        linkIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
        profileId = new ProfileId(profileIdRaw);
        linkId = new LinkId(linkIdRaw);

        profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));
    }

    @Test
    void activatesLinkWhenWithinQuota() {
        ProfileLink inactiveLink = new ProfileLink(
                linkId, profileId, LinkTitle.of("Test"), Optional.empty(), LinkUrl.of("https://t.co"), Optional.empty(), 0, false);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(inactiveLink));
        when(linkRepository.countActiveByProfileId(profileId)).thenReturn(2L);

        useCase.activate(accountIdRaw, profileIdRaw, linkIdRaw);

        assertThat(inactiveLink.isActive()).isTrue();
        verify(linkRepository).save(inactiveLink);
    }

    @Test
    void rejectsActivationWhenQuotaExceeded() {
        ProfileLink inactiveLink = new ProfileLink(
                linkId, profileId, LinkTitle.of("Test"), Optional.empty(), LinkUrl.of("https://t.co"), Optional.empty(), 0, false);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(inactiveLink));
        when(linkRepository.countActiveByProfileId(profileId)).thenReturn(5L);

        assertThatThrownBy(() -> useCase.activate(accountIdRaw, profileIdRaw, linkIdRaw))
                .isInstanceOf(LinkLimitReachedException.class);

        assertThat(inactiveLink.isActive()).isFalse();
        verify(linkRepository, never()).save(any());
    }

    @Test
    void deactivatesActiveLink() {
        ProfileLink activeLink = new ProfileLink(
                linkId, profileId, LinkTitle.of("Test"), Optional.empty(), LinkUrl.of("https://t.co"), Optional.empty(), 0, true);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(activeLink));

        useCase.deactivate(accountIdRaw, profileIdRaw, linkIdRaw);

        assertThat(activeLink.isActive()).isFalse();
        verify(linkRepository).save(activeLink);
    }

    @Test
    void rejectsToggleWhenLinkBelongsToAnotherProfile() {
        ProfileId alienProfileId = new ProfileId(UUID.randomUUID());
        ProfileLink alienLink = new ProfileLink(
                linkId, alienProfileId, LinkTitle.of("Alien"), Optional.empty(), LinkUrl.of("https://a.co"), Optional.empty(), 0, false);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(alienLink));

        assertThatThrownBy(() -> useCase.activate(accountIdRaw, profileIdRaw, linkIdRaw))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).save(any());
    }
}
