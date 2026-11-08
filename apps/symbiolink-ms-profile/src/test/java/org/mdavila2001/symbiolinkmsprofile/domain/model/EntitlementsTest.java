package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileLimitReachedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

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

    @Test
    void enforcesAntiIdorPortContractAndDomainExceptionMessages() {
        assertThat(Arrays.stream(ProfileRepository.class.getDeclaredMethods())
                .map(Method::getName))
                .containsExactlyInAnyOrder(
                        "save", "findByIdAndAccountId", "countByAccountId", "existsByUsername");
        assertThat(new EntitlementsNotReadyException().getMessage()).contains("not ready");
        assertThat(new ProfileAccessDeniedException().getMessage()).contains("Access denied");
        assertThat(new UsernameAlreadyTakenException(Username.of("seba")).getMessage())
                .isEqualTo("Username '@seba' is already taken.");
    }
}
