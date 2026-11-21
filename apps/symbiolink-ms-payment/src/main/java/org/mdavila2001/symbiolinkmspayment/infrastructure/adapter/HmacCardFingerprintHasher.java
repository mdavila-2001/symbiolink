package org.mdavila2001.symbiolinkmspayment.infrastructure.adapter;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Objects;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;
import org.mdavila2001.symbiolinkmspayment.domain.port.CardFingerprintHasher;

/**
 * Computes an irreversible HMAC-SHA256 fingerprint of normalized card digits without storing or logging the PAN.
 */
public class HmacCardFingerprintHasher implements CardFingerprintHasher {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final int LAST4_LEN = 4;
    private static final int MIN_SECRET_BYTES = 32;

    private final byte[] secretKeyBytes;

    public HmacCardFingerprintHasher(String secret) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "payment.card.fingerprint-secret must be at least " + MIN_SECRET_BYTES + " bytes");
        }
        this.secretKeyBytes = secret.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public SimulatedCardDescriptor fingerprint(String normalizedDigits) {
        Objects.requireNonNull(normalizedDigits, "normalizedDigits must not be null");
        String digestHex = computeHmacHex(normalizedDigits);
        String last4 = normalizedDigits.substring(normalizedDigits.length() - LAST4_LEN);
        CardBrand brand = CardBrand.detectFromDigits(normalizedDigits);
        return new SimulatedCardDescriptor(digestHex, last4, brand);
    }

    private String computeHmacHex(String digits) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secretKeyBytes, HMAC_ALGORITHM));
            byte[] rawHmac = mac.doFinal(digits.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(rawHmac);
        } catch (NoSuchAlgorithmException | InvalidKeyException ex) {
            throw new IllegalStateException("Failed to compute card fingerprint", ex);
        }
    }
}
