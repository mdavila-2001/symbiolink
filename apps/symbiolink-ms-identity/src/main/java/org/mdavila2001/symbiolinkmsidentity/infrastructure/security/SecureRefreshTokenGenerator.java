package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import org.mdavila2001.symbiolinkmsidentity.domain.model.GeneratedRefreshToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshTokenGenerator;
import org.springframework.stereotype.Component;

/** 256 bits from SecureRandom, base64url on the wire, SHA-256 hex at rest. */
@Component
public class SecureRefreshTokenGenerator implements RefreshTokenGenerator {

    private static final int TOKEN_BYTES = 32;
    private static final String DIGEST = "SHA-256";

    private final SecureRandom random = new SecureRandom();

    @Override
    public GeneratedRefreshToken generate() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String plain = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        return new GeneratedRefreshToken(plain, hashOf(plain));
    }

    @Override
    public RefreshTokenHash hashOf(String plainToken) {
        try {
            byte[] digest = MessageDigest.getInstance(DIGEST).digest(plainToken.getBytes(StandardCharsets.UTF_8));
            return new RefreshTokenHash(HexFormat.of().formatHex(digest));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(DIGEST + " is mandatory in every JVM", e);
        }
    }
}
