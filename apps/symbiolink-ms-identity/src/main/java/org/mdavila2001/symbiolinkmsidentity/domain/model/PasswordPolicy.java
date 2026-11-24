package org.mdavila2001.symbiolinkmsidentity.domain.model;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.WeakPasswordException;

/** Length-only policy (NIST 800-63B): no composition rules, an upper bound against hashing DoS. */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 128;

    private PasswordPolicy() {
    }

    public static void ensureAcceptable(String rawPassword) {
        int length = rawPassword == null ? 0 : rawPassword.length();
        if (length < MIN_LENGTH || length > MAX_LENGTH) {
            throw new WeakPasswordException(MIN_LENGTH, MAX_LENGTH);
        }
    }
}
