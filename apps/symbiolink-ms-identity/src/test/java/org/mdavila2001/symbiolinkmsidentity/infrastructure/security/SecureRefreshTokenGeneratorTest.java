package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.model.GeneratedRefreshToken;

class SecureRefreshTokenGeneratorTest {

    private final SecureRefreshTokenGenerator generator = new SecureRefreshTokenGenerator();

    @Test
    void generatesAnUrlSafeTokenOf256Bits() {
        GeneratedRefreshToken token = generator.generate();

        assertThat(token.plainText()).hasSize(43).matches("[A-Za-z0-9_-]+");
    }

    @Test
    void persistsOnlyTheSha256HexOfTheToken() {
        GeneratedRefreshToken token = generator.generate();

        assertThat(token.hash().value()).hasSize(64).matches("[0-9a-f]+").isNotEqualTo(token.plainText());
        assertThat(generator.hashOf(token.plainText())).isEqualTo(token.hash());
    }

    @Test
    void knownDigest() {
        assertThat(generator.hashOf("abc").value())
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    @Test
    void neverRepeats() {
        assertThat(generator.generate().plainText()).isNotEqualTo(generator.generate().plainText());
    }
}
