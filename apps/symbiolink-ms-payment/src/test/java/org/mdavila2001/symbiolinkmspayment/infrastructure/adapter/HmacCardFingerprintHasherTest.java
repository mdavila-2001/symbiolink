package org.mdavila2001.symbiolinkmspayment.infrastructure.adapter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;

class HmacCardFingerprintHasherTest {

    @org.junit.jupiter.api.Test
    void rejectsABlankOrTooShortSecretSoTheServiceNeverStartsWithAWeakKey() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new HmacCardFingerprintHasher(null))
                .isInstanceOf(IllegalArgumentException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new HmacCardFingerprintHasher("  "))
                .isInstanceOf(IllegalArgumentException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> new HmacCardFingerprintHasher("short-secret"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("32");
    }

    @Test
    void computesDeterministicIrreversibleHmacAndDetectsBrands() {
        HmacCardFingerprintHasher hasher = new HmacCardFingerprintHasher("super-secret-fingerprint-key-32!!");
        String visaPan = "4242424242424242";
        String mcPan = "5100000000000002";

        SimulatedCardDescriptor visaDesc = hasher.fingerprint(visaPan);
        SimulatedCardDescriptor visaRepeat = hasher.fingerprint(visaPan);
        SimulatedCardDescriptor mcDesc = hasher.fingerprint(mcPan);

        assertEquals(visaDesc.fingerprint(), visaRepeat.fingerprint());
        assertNotEquals(visaDesc.fingerprint(), mcDesc.fingerprint());
        assertEquals(64, visaDesc.fingerprint().length());
        assertFalse(visaDesc.fingerprint().contains("4242"));
        assertEquals("4242", visaDesc.last4());
        assertEquals(CardBrand.VISA, visaDesc.brand());
        assertEquals(CardBrand.MASTERCARD, mcDesc.brand());
    }
}
