package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;

public record BlockView(
        UUID id,
        UUID profileId,
        UUID parentBlockId,
        String type,
        int sortOrder,
        boolean active,
        String configuration) {

    public static BlockView fromDomain(ContentBlock block) {
        return new BlockView(
                block.id().value(),
                block.profileId().value(),
                block.parentBlockId().map(BlockId::value).orElse(null),
                block.type().name(),
                block.sortOrder(),
                block.isActive(),
                block.configuration());
    }
}
