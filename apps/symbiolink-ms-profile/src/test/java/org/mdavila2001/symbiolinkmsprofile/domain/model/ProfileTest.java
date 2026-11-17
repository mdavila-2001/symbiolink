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

    @Test
    void enforceEntitlementsResetsBrandingAndPremiumThemeOnlyWhenCapabilitiesLost() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = Profile.createPending(accountId, DisplayName.defaultName());
        profile.selectTemplate("creator");
        profile.updateHideBranding(true);

        Entitlements proEntitlements = new Entitlements(
                accountId, "PRO", 10, -1, true, true, true, true);
        TemplatePolicy creatorPolicy = new TemplatePolicy("creator", true, true, 1L);
        profile.enforceEntitlements(proEntitlements, creatorPolicy);
        assertThat(profile.themeId()).isEqualTo("creator");
        assertThat(profile.isHideBranding()).isTrue();

        Entitlements basicEntitlements = Entitlements.basicFor(accountId);
        profile.enforceEntitlements(basicEntitlements, creatorPolicy);
        assertThat(profile.themeId()).isEqualTo("minimal");
        assertThat(profile.isHideBranding()).isFalse();

        profile.selectTemplate("dark");
        profile.enforceEntitlements(basicEntitlements, new TemplatePolicy("dark", false, true, 1L));
        assertThat(profile.themeId()).isEqualTo("dark");

        profile.enforceEntitlements(basicEntitlements, new TemplatePolicy("dark", false, false, 2L));
        assertThat(profile.themeId()).isEqualTo("minimal");
    }

    @Test
    void suspendsActiveAndPendingProfilesAndIsIdempotentOnSuspended() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile active = Profile.createPending(accountId, DisplayName.defaultName());
        active.claimUsername(Username.of("activeuser"));
        Profile pending = Profile.createPending(accountId, DisplayName.defaultName());

        active.suspend();
        pending.suspend();
        active.suspend();

        assertThat(active.status()).isEqualTo(ProfileStatus.SUSPENDED);
        assertThat(pending.status()).isEqualTo(ProfileStatus.SUSPENDED);
    }

    @Test
    void reactivatesSuspendedProfileToActiveAndRejectsInvalidReactivationTransitions() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile suspended = Profile.restore(ProfileId.newId(), accountId, DisplayName.defaultName())
                .restoreLifecycle(Optional.of(Username.of("suspended")), ProfileStatus.SUSPENDED, 1L);
        Profile pending = Profile.createPending(accountId, DisplayName.defaultName());
        Profile active = Profile.createPending(accountId, DisplayName.defaultName());
        active.claimUsername(Username.of("active"));

        suspended.reactivate();

        assertThat(suspended.status()).isEqualTo(ProfileStatus.ACTIVE);
        assertThatThrownBy(pending::reactivate).isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(active::reactivate).isInstanceOf(InvalidStateTransitionException.class);
    }
}
