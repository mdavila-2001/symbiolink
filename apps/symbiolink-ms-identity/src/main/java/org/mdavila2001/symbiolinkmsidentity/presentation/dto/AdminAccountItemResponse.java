package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummary;

public record AdminAccountItemResponse(
        String accountId, String maskedEmail, String role, String status, Instant createdAt) {

    public static AdminAccountItemResponse from(AccountSummary summary) {
        return new AdminAccountItemResponse(
                summary.accountId().toString(),
                summary.maskedEmail(),
                summary.role().name(),
                summary.status().name(),
                summary.createdAt());
    }
}
