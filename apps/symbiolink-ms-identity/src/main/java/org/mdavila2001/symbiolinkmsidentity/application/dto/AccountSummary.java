package org.mdavila2001.symbiolinkmsidentity.application.dto;

import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;

/** Administrative read view of an account; intentionally omits email, password hash and lock state. */
public record AccountSummary(AccountId accountId, String maskedEmail, Role role, AccountStatus status, Instant createdAt) {
}
