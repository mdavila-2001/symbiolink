package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;

class Argon2PasswordHasherAdapterTest {

    private final Argon2PasswordHasherAdapter hasher = new Argon2PasswordHasherAdapter();

    @Test
    void producesArgon2idWithTheOwaspProfile() {
        PasswordHash hash = hasher.hash("correct horse battery staple");

        assertThat(hash.value()).startsWith("$argon2id$v=19$m=19456,t=2,p=1$");
    }

    @Test
    void verifiesTheRightPasswordAndRejectsTheWrongOne() {
        PasswordHash hash = hasher.hash("correct horse battery staple");

        assertThat(hasher.matches("correct horse battery staple", hash)).isTrue();
        assertThat(hasher.matches("Correct horse battery staple", hash)).isFalse();
    }

    @Test
    void saltsEveryHash() {
        assertThat(hasher.hash("same password").value()).isNotEqualTo(hasher.hash("same password").value());
    }
}
