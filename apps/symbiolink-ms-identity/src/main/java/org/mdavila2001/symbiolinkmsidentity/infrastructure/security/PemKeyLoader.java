package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

/** Reads the PEM pair produced by infra/scripts/generate-jwt-keys.mjs (PKCS#8 private, SPKI public). */
public final class PemKeyLoader {

    private static final String RSA = "RSA";

    private PemKeyLoader() {
    }

    public static PrivateKey loadPrivateKey(Path file) {
        try {
            return KeyFactory.getInstance(RSA).generatePrivate(new PKCS8EncodedKeySpec(decode(file)));
        } catch (GeneralSecurityException e) {
            throw unreadable(file, e);
        }
    }

    public static PublicKey loadPublicKey(Path file) {
        try {
            return KeyFactory.getInstance(RSA).generatePublic(new X509EncodedKeySpec(decode(file)));
        } catch (GeneralSecurityException e) {
            throw unreadable(file, e);
        }
    }

    private static byte[] decode(Path file) {
        try {
            String pem = Files.readString(file, StandardCharsets.US_ASCII);
            String body = pem.replaceAll("-----(BEGIN|END) [A-Z ]+-----", "").replaceAll("\\s", "");
            return Base64.getDecoder().decode(body);
        } catch (IOException | IllegalArgumentException e) {
            throw unreadable(file, e);
        }
    }

    private static IllegalStateException unreadable(Path file, Exception cause) {
        return new IllegalStateException("Cannot read the RSA key at " + file.toAbsolutePath(), cause);
    }
}
