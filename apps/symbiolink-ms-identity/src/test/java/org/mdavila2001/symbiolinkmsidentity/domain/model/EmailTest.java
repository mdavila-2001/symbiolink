package org.mdavila2001.symbiolinkmsidentity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;

class EmailTest {

    @Test
    void trimsAndLowercases() {
        assertThat(Email.of("  Dev.Eloper@SymbioLink.IO ").value()).isEqualTo("dev.eloper@symbiolink.io");
    }

    @Test
    void sameAddressWithDifferentCaseIsEqual() {
        assertThat(Email.of("A@b.io")).isEqualTo(Email.of("a@B.IO"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "plain", "@b.io", "a@", "a@b", "a@b.", "a@.io", "a@@b.io", "a b@c.io"})
    void rejectsMalformedAddresses(String raw) {
        assertThatThrownBy(() -> Email.of(raw)).isInstanceOf(InvalidEmailException.class);
    }

    @Test
    void rejectsNull() {
        assertThatThrownBy(() -> Email.of(null)).isInstanceOf(InvalidEmailException.class);
    }

    @Test
    void rejectsAddressesLongerThanTheColumn() {
        String tooLong = "a".repeat(251) + "@b.io";
        assertThatThrownBy(() -> Email.of(tooLong)).isInstanceOf(InvalidEmailException.class);
    }
}
