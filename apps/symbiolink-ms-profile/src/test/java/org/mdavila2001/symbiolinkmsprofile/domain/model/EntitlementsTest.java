package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;

class EntitlementsTest {

    @Test
    void createsBasicEntitlementsWithOneProfileAndFiveActiveLinks() {
        AccountId accountId = new AccountId(UUID.randomUUID());

        Entitlements entitlements = Entitlements.basicFor(accountId);

        assertThat(entitlements.accountId()).isEqualTo(accountId);
        assertThat(entitlements.maxProfiles()).isEqualTo(1);
        assertThat(entitlements.maxActiveLinks()).isEqualTo(5);
    }

    @Test
    void allowsCreatingProfileWhenCurrentCountIsBelowLimit() {
        Entitlements entitlements = Entitlements.basicFor(new AccountId(UUID.randomUUID()));

        assertThatCode(() -> entitlements.ensureCanCreateProfile(0L))
                .doesNotThrowAnyException();
    }

    @Test
    void throwsProfileLimitReachedExceptionWhenCurrentCountReachesLimit() {
        Entitlements entitlements = Entitlements.basicFor(new AccountId(UUID.randomUUID()));

        assertThatThrownBy(() -> entitlements.ensureCanCreateProfile(1L))
                .isInstanceOf(ProfileLimitReachedException.class)
                .hasMessage("Maximum number of profiles (1) reached for current plan tier.");
    }

    @Test
    void rejectsNonPositiveLimits() {
        AccountId accountId = new AccountId(UUID.randomUUID());

        assertThatThrownBy(() -> new Entitlements(accountId, 0, 5))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new Entitlements(accountId, 1, 0))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
