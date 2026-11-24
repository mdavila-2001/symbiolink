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

class ReactivateAccountProfilesUseCaseTest {

    private ProfileRepository profileRepository;
    private ProcessedEventRepository processedEventRepository;
    private ReactivateAccountProfilesUseCase useCase;
    private UUID accountIdRaw;
    private AccountId accountId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        processedEventRepository = mock(ProcessedEventRepository.class);
        useCase = new ReactivateAccountProfilesUseCase(profileRepository, processedEventRepository);
        accountIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
    }

    @Test
    void reactivatesOnlySuspendedProfilesAndPreservesPendingAndActiveProfiles() {
        UUID eventId = UUID.randomUUID();
        Profile suspended = profileWithStatus(Optional.of("suspendeduser"), ProfileStatus.SUSPENDED);
        Profile pending = Profile.createPending(accountId, DisplayName.defaultName());
        Profile alreadyActive = profileWithStatus(Optional.of("activeuser"), ProfileStatus.ACTIVE);
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId))
                .thenReturn(List.of(suspended, pending, alreadyActive));

        useCase.execute(eventId, accountIdRaw);

        assertThat(suspended.status()).isEqualTo(ProfileStatus.ACTIVE);
        assertThat(pending.status()).isEqualTo(ProfileStatus.PENDING);
        assertThat(alreadyActive.status()).isEqualTo(ProfileStatus.ACTIVE);
        verify(profileRepository, times(1)).save(suspended);
        verify(profileRepository, never()).save(pending);
        verify(profileRepository, never()).save(alreadyActive);
        verify(processedEventRepository).markProcessed(eventId, ReactivateAccountProfilesUseCase.EVENT_TYPE);
    }

    @Test
    void completesCleanlyWhenNoSuspendedProfilesExist() {
        UUID eventId = UUID.randomUUID();
        Profile pending = Profile.createPending(accountId, DisplayName.defaultName());
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(pending));

        useCase.execute(eventId, accountIdRaw);

        verify(profileRepository, never()).save(any());
        verify(processedEventRepository).markProcessed(eventId, ReactivateAccountProfilesUseCase.EVENT_TYPE);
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
        Profile suspended = profileWithStatus(Optional.of("failreactivate"), ProfileStatus.SUSPENDED);
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(suspended));
        when(profileRepository.save(suspended)).thenThrow(new IllegalStateException("DB failure"));

        assertThatThrownBy(() -> useCase.execute(eventId, accountIdRaw))
                .isInstanceOf(IllegalStateException.class);

        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    private Profile profileWithStatus(Optional<String> username, ProfileStatus status) {
        return Profile.restore(ProfileId.newId(), accountId, DisplayName.defaultName())
                .restoreLifecycle(username.map(Username::of), status, 1L);
    }
}
