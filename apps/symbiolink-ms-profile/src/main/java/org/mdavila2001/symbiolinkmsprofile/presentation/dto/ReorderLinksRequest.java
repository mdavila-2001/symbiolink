package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.List;
import java.util.UUID;

public record ReorderLinksRequest(List<UUID> linkIds) {
}
