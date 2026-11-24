package org.mdavila2001.symbiolinkmsidentity.domain.model;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.WeakPasswordException;

class PasswordPolicyTest {

    @Test
    void acceptsTheBoundaries() {
        assertThatCode(() -> PasswordPolicy.ensureAcceptable("12345678")).doesNotThrowAnyException();
        assertThatCode(() -> PasswordPolicy.ensureAcceptable("x".repeat(128))).doesNotThrowAnyException();
    }

    @Test
    void rejectsTooShort() {
        assertThatThrownBy(() -> PasswordPolicy.ensureAcceptable("1234567")).isInstanceOf(WeakPasswordException.class);
    }

    @Test
    void rejectsTooLongToAvoidHashingDenialOfService() {
        assertThatThrownBy(() -> PasswordPolicy.ensureAcceptable("x".repeat(129)))
                .isInstanceOf(WeakPasswordException.class);
    }

    @Test
    void rejectsNull() {
        assertThatThrownBy(() -> PasswordPolicy.ensureAcceptable(null)).isInstanceOf(WeakPasswordException.class);
    }
}
