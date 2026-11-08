package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mdavila2001.symbiolinkmsidentity.support.TestInfrastructure;

class PemKeyLoaderTest {

    @Test
    void readsThePkcs8PrivateAndSpkiPublicKeysTheGeneratorWrites() {
        Path directory = TestInfrastructure.keyDirectory();

        assertThat(PemKeyLoader.loadPrivateKey(directory.resolve("private.key")).getAlgorithm()).isEqualTo("RSA");
        assertThat(PemKeyLoader.loadPublicKey(directory.resolve("public.key")).getAlgorithm()).isEqualTo("RSA");
    }

    @Test
    void failsLoudlyWhenTheFileIsMissing(@TempDir Path directory) {
        assertThatThrownBy(() -> PemKeyLoader.loadPrivateKey(directory.resolve("absent.key")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("absent.key");
    }

    @Test
    void failsLoudlyWhenTheContentIsNotAKey(@TempDir Path directory) throws IOException {
        Path file = Files.writeString(directory.resolve("junk.key"), "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----\n");

        assertThatThrownBy(() -> PemKeyLoader.loadPrivateKey(file)).isInstanceOf(IllegalStateException.class);
    }
}
