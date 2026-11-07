package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Locale;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;

/** Normalised e-mail: the DDL unique constraint is case-sensitive, so normalising here makes it case-insensitive. */
public record Email(String value) {

    private static final int MAX_LENGTH = 255;
    private static final char AT = '@';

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
