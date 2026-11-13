package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventRecorder;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxRecord;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mockito.ArgumentCaptor;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidUsernameException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class ClaimUsernameUseCaseTest {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private ClaimUsernameUseCase buildUseCase(ProfileRepository profileRepository, ProfileOutboxService outboxService) {
        return new ClaimUsernameUseCase(profileRepository, new OutboxEventRecorder(outboxService, OBJECT_MAPPER));
    }

    @Test
    void throwsProfileAccessDeniedExceptionWhenProfileBelongsToAnotherAccountOrDoesNotExist() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        ClaimUsernameUseCase useCase = buildUseCase(profileRepository, record -> {});

        UUID profileId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        when(profileRepository.findByIdAndAccountId(
                        new ProfileId(profileId), new AccountId(accountId)))
                .thenReturn(Optional.empty());

        ClaimUsernameCommand command = new ClaimUsernameCommand(profileId, accountId, "seba_01");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(profileRepository, never()).save(any());
    }

    @Test
    void throwsUsernameAlreadyTakenExceptionWhenUsernameExists() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        ClaimUsernameUseCase useCase = buildUseCase(profileRepository, record -> {});

        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        when(profileRepository.findByIdAndAccountId(profile.id(), accountId))
                .thenReturn(Optional.of(profile));
        when(profileRepository.existsByUsername(Username.of("seba_01"))).thenReturn(true);

        ClaimUsernameCommand command =
                new ClaimUsernameCommand(profile.id().value(), accountId.value(), "Seba_01");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(UsernameAlreadyTakenException.class);
        verify(profileRepository, never()).save(any());
    }

    @Test
    void throwsInvalidUsernameExceptionWhenUsernameFormatIsInvalid() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        ClaimUsernameUseCase useCase = buildUseCase(profileRepository, record -> {});

        ClaimUsernameCommand command =
                new ClaimUsernameCommand(UUID.randomUUID(), UUID.randomUUID(), "ab");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(InvalidUsernameException.class);
        verify(profileRepository, never()).findByIdAndAccountId(any(), any());
    }

    @Test
    void throwsInvalidStateTransitionExceptionWhenProfileAlreadyActive() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        ClaimUsernameUseCase useCase = buildUseCase(profileRepository, record -> {});

        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        profile.claimUsername(Username.of("initial_slug"));
        when(profileRepository.findByIdAndAccountId(profile.id(), accountId))
                .thenReturn(Optional.of(profile));
        when(profileRepository.existsByUsername(Username.of("new_slug"))).thenReturn(false);

        ClaimUsernameCommand command =
                new ClaimUsernameCommand(profile.id().value(), accountId.value(), "new_slug");

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(InvalidStateTransitionException.class);
        verify(profileRepository, never()).save(any());
    }

    @Test
    void claimsNormalizedUsernameAndActivatesPendingProfile() throws Exception {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        ProfileOutboxService outboxService = mock(ProfileOutboxService.class);
        ClaimUsernameUseCase useCase = buildUseCase(profileRepository, outboxService);

        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        when(profileRepository.findByIdAndAccountId(profile.id(), accountId))
                .thenReturn(Optional.of(profile));
        when(profileRepository.existsByUsername(Username.of("seba_dev"))).thenReturn(false);
        when(profileRepository.save(any(Profile.class)))
                .thenAnswer(inv -> inv.getArgument(0, Profile.class));

        ProfileView view = useCase.execute(
                new ClaimUsernameCommand(profile.id().value(), accountId.value(), "  Seba_Dev "));

        assertThat(view.status()).isEqualTo("ACTIVE");
        assertThat(view.username()).contains("seba_dev");

        ArgumentCaptor<OutboxRecord> captor = ArgumentCaptor.forClass(OutboxRecord.class);
        verify(outboxService).recordEvent(captor.capture());
        JsonNode json = OBJECT_MAPPER.readTree(captor.getValue().payloadJson());
        assertThat(json.get("profileId").asText()).isEqualTo(profile.id().value().toString());
        assertThat(json.get("accountId").asText()).isEqualTo(accountId.value().toString());
        assertThat(json.get("username").asText()).isEqualTo("seba_dev");
    }
}
