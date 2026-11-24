package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Locale;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;

/** Normalised e-mail: the DDL unique constraint is case-sensitive, so normalising here makes it case-insensitive. */
public record Email(String value) {

    private static final int MAX_LENGTH = 255;
    private static final char AT = '@';
    private static final String MASK = "***";
    private static final int MIN_LOCAL_FOR_LAST_CHAR = 3;

    public Email {
        Objects.requireNonNull(value, "value");
    }

    public static Email of(String raw) {
        String normalised = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if (!isWellFormed(normalised)) {
            throw new InvalidEmailException();
        }
        return new Email(normalised);
    }

    public String masked() {
        int at = value.indexOf(AT);
        String local = value.substring(0, at);
        String domain = value.substring(at);
        if (local.length() < MIN_LOCAL_FOR_LAST_CHAR) {
            return local.charAt(0) + MASK + domain;
        }
        return local.charAt(0) + MASK + local.charAt(local.length() - 1) + domain;
    }

    private static boolean isWellFormed(String candidate) {
        int at = candidate.indexOf(AT);
        boolean singleAt = at > 0 && at == candidate.lastIndexOf(AT);
        return singleAt
                && candidate.length() <= MAX_LENGTH
                && candidate.indexOf(' ') < 0
                && hasDomainWithDot(candidate.substring(at + 1));
    }

    private static boolean hasDomainWithDot(String domain) {
        int dot = domain.lastIndexOf('.');
        return dot > 0 && dot < domain.length() - 1;
    }
}
