package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidUsernameException;

class UsernameTest {

    @Test
    void normalizesUsernameByTrimmingAndLowercasing() {
        Username username = Username.of("  Seba_01 ");

        assertThat(username.value()).isEqualTo("seba_01");
    }

    @ParameterizedTest
    @ValueSource(strings = {"ab", "a b c", "ñandú", "a123456789012345678901234567890", "", "   ", "@seba"})
    void rejectsInvalidUsernameFormats(String candidate) {
        assertThatThrownBy(() -> Username.of(candidate))
                .isInstanceOf(InvalidUsernameException.class);
    }

    @Test
    void rejectsNullUsername() {
        assertThatThrownBy(() -> Username.of(null))
                .isInstanceOf(InvalidUsernameException.class);
    }

    @Test
    void createsDefaultAndCustomDisplayNameWithinBounds() {
        assertThat(DisplayName.defaultName().value()).isEqualTo("Nuevo Perfil");
        assertThat(DisplayName.ofOptional("  Mi Estudio  ").value()).isEqualTo("Mi Estudio");
        assertThat(DisplayName.ofOptional("   ").value()).isEqualTo("Nuevo Perfil");
        assertThat(DisplayName.ofOptional(null).value()).isEqualTo("Nuevo Perfil");
    }

    @Test
    void rejectsDisplayNameExceeding128Characters() {
        String tooLong = "x".repeat(129);
        assertThatThrownBy(() -> new DisplayName(tooLong))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void createsProfileIdAndAccountIdWithNonNullUuid() {
        ProfileId profileId = ProfileId.newId();
        AccountId accountId = new AccountId(UUID.randomUUID());

        assertThat(profileId.value()).isNotNull();
        assertThat(accountId.value()).isNotNull();
    }
}
