package org.mdavila2001.symbiolinkmsidentity.domain.port;

import org.mdavila2001.symbiolinkmsidentity.domain.model.GeneratedRefreshToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;

public interface RefreshTokenGenerator {

    GeneratedRefreshToken generate();

    RefreshTokenHash hashOf(String plainToken);
}
