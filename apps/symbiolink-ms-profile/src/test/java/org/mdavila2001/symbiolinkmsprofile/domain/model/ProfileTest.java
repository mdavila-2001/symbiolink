package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;

class ProfileTest {

    @Test
    void createsPendingProfileWithoutUsername() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        DisplayName displayName = DisplayName.defaultName();

        Profile profile = Profile.createPending(accountId, displayName);

        assertThat(profile.id()).isNotNull();
        assertThat(profile.accountId()).isEqualTo(accountId);
        assertThat(profile.displayName()).isEqualTo(displayName);
        assertThat(profile.status()).isEqualTo(ProfileStatus.PENDING);
        assertThat(profile.username()).isEmpty();
        assertThat(profile.version()).isZero();
    }

    @Test
    void claimsUsernameOnPendingProfileAndTransitionsToActive() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        Username username = Username.of("seba");

        profile.claimUsername(username);

        assertThat(profile.status()).isEqualTo(ProfileStatus.ACTIVE);
        assertThat(profile.username()).contains(username);
    }

    @Test
    void rejectsClaimingUsernameWhenProfileAlreadyActive() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        profile.claimUsername(Username.of("seba"));

        assertThatThrownBy(() -> profile.claimUsername(Username.of("otro")))
                .isInstanceOf(InvalidStateTransitionException.class);
    }

    @Test
    void rejectsClaimingUsernameWhenProfileIsSuspended() {
        Profile profile = Profile.restore(
                        ProfileId.newId(),
                        new AccountId(UUID.randomUUID()),
                        DisplayName.defaultName())
                .restoreLifecycle(Optional.of(Username.of("seba")), ProfileStatus.SUSPENDED, 2L);

        assertThat(profile.status()).isEqualTo(ProfileStatus.SUSPENDED);
        assertThat(profile.version()).isEqualTo(2L);
        assertThatThrownBy(() -> profile.claimUsername(Username.of("nuevo")))
                .isInstanceOf(InvalidStateTransitionException.class);
    }
}
