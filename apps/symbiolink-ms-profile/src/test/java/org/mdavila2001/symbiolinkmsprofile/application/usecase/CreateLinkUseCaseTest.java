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
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class CreateLinkUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private EntitlementsRepository entitlementsRepository;
    private CreateLinkUseCase useCase;

    private UUID accountIdRaw;
    private UUID profileIdRaw;
    private AccountId accountId;
    private ProfileId profileId;
    private Profile profile;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        useCase = new CreateLinkUseCase(profileRepository, linkRepository, entitlementsRepository);

        accountIdRaw = UUID.randomUUID();
        profileIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
        profileId = new ProfileId(profileIdRaw);
        profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));
    }

    @Test
    void createsLinkSuccessfullyWhenWithinQuota() {
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(linkRepository.countActiveByProfileId(profileId)).thenReturn(2L);
        when(linkRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CreateLinkCommand command = new CreateLinkCommand(
                accountIdRaw,
                profileIdRaw,
                "GitHub",
                Optional.of("Official Profile"),
                "https://github.com/alice");

        LinkView result = useCase.execute(command);

        assertThat(result.title()).isEqualTo("GitHub");
        assertThat(result.targetUrl()).isEqualTo("https://github.com/alice");
        assertThat(result.isActive()).isTrue();
        verify(linkRepository).save(any());
    }

    @Test
    void rejectsCreationWhenQuotaExceeded() {
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(linkRepository.countActiveByProfileId(profileId)).thenReturn(5L);

        CreateLinkCommand command = new CreateLinkCommand(
                accountIdRaw,
                profileIdRaw,
                "Link 6",
                Optional.empty(),
                "https://example.com/6");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(LinkLimitReachedException.class);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void rejectsCreationWhenUserDoesNotOwnProfile() {
        UUID attackerAccountIdRaw = UUID.randomUUID();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));

        CreateLinkCommand command = new CreateLinkCommand(
                attackerAccountIdRaw,
                profileIdRaw,
                "Attacker Link",
                Optional.empty(),
                "https://malicious.com");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).save(any());
    }
}
