package org.mdavila2001.symbiolinkmsidentity.domain.port;

import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;

public interface PasswordHasher {

    PasswordHash hash(String rawPassword);

    boolean matches(String rawPassword, PasswordHash hash);
}
