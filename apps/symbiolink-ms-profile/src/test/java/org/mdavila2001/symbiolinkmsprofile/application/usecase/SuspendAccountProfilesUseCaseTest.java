package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class SuspendAccountProfilesUseCaseTest {

    private ProfileRepository profileRepository;
    private ProcessedEventRepository processedEventRepository;
    private SuspendAccountProfilesUseCase useCase;
    private UUID accountIdRaw;
    private AccountId accountId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        processedEventRepository = mock(ProcessedEventRepository.class);
        useCase = new SuspendAccountProfilesUseCase(profileRepository, processedEventRepository);
        accountIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
    }

    @Test
    void suspendsOnlyActiveProfilesAndPreservesPendingAndSuspendedProfiles() {
        UUID eventId = UUID.randomUUID();
        Profile active1 = activeProfile("userone");
        Profile active2 = activeProfile("usertwo");
        Profile pending = Profile.createPending(accountId, DisplayName.defaultName());
        Profile alreadySuspended = Profile.restore(ProfileId.newId(), accountId, DisplayName.defaultName())
                .restoreLifecycle(Optional.of(Username.of("alreadysusp")), ProfileStatus.SUSPENDED, 1L);
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId))
                .thenReturn(List.of(active1, active2, pending, alreadySuspended));

        useCase.execute(eventId, accountIdRaw);

        assertThat(active1.status()).isEqualTo(ProfileStatus.SUSPENDED);
        assertThat(active2.status()).isEqualTo(ProfileStatus.SUSPENDED);
        assertThat(pending.status()).isEqualTo(ProfileStatus.PENDING);
        assertThat(alreadySuspended.status()).isEqualTo(ProfileStatus.SUSPENDED);
        verify(profileRepository, times(1)).save(active1);
        verify(profileRepository, times(1)).save(active2);
        verify(profileRepository, never()).save(pending);
        verify(profileRepository, never()).save(alreadySuspended);
        verify(processedEventRepository).markProcessed(eventId, SuspendAccountProfilesUseCase.EVENT_TYPE);
    }

    @Test
    void completesCleanlyWhenAccountHasNoProfiles() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of());

        useCase.execute(eventId, accountIdRaw);

        verify(profileRepository, never()).save(any());
        verify(processedEventRepository).markProcessed(eventId, SuspendAccountProfilesUseCase.EVENT_TYPE);
    }

    @Test
    void skipsProcessingWhenEventAlreadyProcessed() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(true);

        useCase.execute(eventId, accountIdRaw);

        verify(profileRepository, never()).findByAccountId(any());
        verify(profileRepository, never()).save(any());
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void doesNotMarkEventProcessedWhenSaveFails() {
        UUID eventId = UUID.randomUUID();
        Profile active = activeProfile("failinguser");
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(active));
        when(profileRepository.save(active)).thenThrow(new IllegalStateException("DB failure"));

        assertThatThrownBy(() -> useCase.execute(eventId, accountIdRaw))
                .isInstanceOf(IllegalStateException.class);

        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    private Profile activeProfile(String username) {
        return Profile.restore(ProfileId.newId(), accountId, DisplayName.defaultName())
                .restoreLifecycle(Optional.of(Username.of(username)), ProfileStatus.ACTIVE, 1L);
    }
}
