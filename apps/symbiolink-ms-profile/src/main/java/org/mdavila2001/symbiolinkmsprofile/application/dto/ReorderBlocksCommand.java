package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.List;
import java.util.UUID;

public record ReorderBlocksCommand(
        UUID accountId,
        UUID profileId,
        List<UUID> blockIds) {
}
