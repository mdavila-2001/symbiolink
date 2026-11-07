package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.IssuedAccessToken;

public interface AccessTokenIssuer {

    IssuedAccessToken issueFor(Account account, Instant now);
}
