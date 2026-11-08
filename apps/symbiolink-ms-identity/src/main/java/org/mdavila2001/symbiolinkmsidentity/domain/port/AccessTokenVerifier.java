package org.mdavila2001.symbiolinkmsidentity.domain.port;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccessTokenClaims;

public interface AccessTokenVerifier {

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException when not trustworthy */
    AccessTokenClaims verify(String token);
}
