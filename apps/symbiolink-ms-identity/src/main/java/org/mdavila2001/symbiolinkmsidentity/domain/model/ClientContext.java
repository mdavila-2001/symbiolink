package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Objects;
import java.util.Optional;

/** Where a session was opened from (ip_address / device_fingerprint in the DDL). */
public record ClientContext(Optional<String> ipAddress, Optional<String> deviceFingerprint) {

    private static final int MAX_IP_LENGTH = 45;
    private static final int MAX_FINGERPRINT_LENGTH = 255;

    public ClientContext {
        Objects.requireNonNull(ipAddress, "ipAddress");
        Objects.requireNonNull(deviceFingerprint, "deviceFingerprint");
    }

    public static ClientContext unknown() {
        return new ClientContext(Optional.empty(), Optional.empty());
    }

    public static ClientContext of(String ipAddress, String userAgent) {
        return new ClientContext(
                normalise(ipAddress, MAX_IP_LENGTH), normalise(userAgent, MAX_FINGERPRINT_LENGTH));
    }

    private static Optional<String> normalise(String raw, int maxLength) {
        return Optional.ofNullable(raw)
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .map(value -> value.length() > maxLength ? value.substring(0, maxLength) : value);
    }
}
