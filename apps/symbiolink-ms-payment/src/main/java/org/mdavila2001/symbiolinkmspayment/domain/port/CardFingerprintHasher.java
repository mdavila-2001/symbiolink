package org.mdavila2001.symbiolinkmspayment.domain.port;

import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;

public interface CardFingerprintHasher {

    SimulatedCardDescriptor fingerprint(String normalizedDigits);
}
