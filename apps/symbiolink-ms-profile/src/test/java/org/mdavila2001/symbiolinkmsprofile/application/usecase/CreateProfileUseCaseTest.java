package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mockito.InOrder;

class CreateProfileUseCaseTest {

    @Test
    void throwsEntitlementsNotReadyExceptionWhenProjectionDoesNotExist() {
        EntitlementsRepository entitlementsRepository = mock(EntitlementsRepository.class);
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        CreateProfileUseCase useCase =
                new CreateProfileUseCase(entitlementsRepository, profileRepository);

        UUID accountId = UUID.randomUUID();
        when(entitlementsRepository.findForUpdate(new AccountId(accountId)))
                .thenReturn(Optional.empty());

        CreateProfileCommand command = new CreateProfileCommand(accountId, Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(EntitlementsNotReadyException.class);
        verify(profileRepository, never()).save(any());
    }

    @Test
    void throwsProfileLimitReachedExceptionWhenAccountReachedMaxProfiles() {
        EntitlementsRepository entitlementsRepository = mock(EntitlementsRepository.class);
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        CreateProfileUseCase useCase =
                new CreateProfileUseCase(entitlementsRepository, profileRepository);

        UUID rawAccountId = UUID.randomUUID();
        AccountId accountId = new AccountId(rawAccountId);
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(profileRepository.countByAccountId(accountId)).thenReturn(1L);

        CreateProfileCommand command = new CreateProfileCommand(rawAccountId, Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileLimitReachedException.class);
        verify(profileRepository, never()).save(any());
    }

    @Test
    void locksEntitlementsCountsAndSavesPendingProfileWhenQuotaAllows() {
        EntitlementsRepository entitlementsRepository = mock(EntitlementsRepository.class);
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        CreateProfileUseCase useCase =
                new CreateProfileUseCase(entitlementsRepository, profileRepository);

        UUID rawAccountId = UUID.randomUUID();
        AccountId accountId = new AccountId(rawAccountId);
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(profileRepository.countByAccountId(accountId)).thenReturn(0L);
        when(profileRepository.save(any(Profile.class)))
                .thenAnswer(inv -> inv.getArgument(0, Profile.class));

        ProfileView view = useCase.execute(
                new CreateProfileCommand(rawAccountId, Optional.of("Perfil Principal")));

        assertThat(view.id()).isNotNull();
        assertThat(view.displayName()).isEqualTo("Perfil Principal");
        assertThat(view.status()).isEqualTo("PENDING");
        assertThat(view.username()).isEmpty();

        InOrder inOrder = inOrder(entitlementsRepository, profileRepository);
        inOrder.verify(entitlementsRepository).findForUpdate(accountId);
        inOrder.verify(profileRepository).countByAccountId(accountId);
        inOrder.verify(profileRepository).save(any(Profile.class));
    }
}
