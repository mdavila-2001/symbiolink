package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;

public record BlockResponse(
        UUID id,
        UUID profileId,
        UUID parentBlockId,
        String type,
        int sortOrder,
        boolean active,
        String configuration) {

    public static BlockResponse from(BlockView view) {
        Objects.requireNonNull(view, "BlockView must not be null");
        return new BlockResponse(
                view.id(),
                view.profileId(),
                view.parentBlockId(),
                view.type(),
                view.sortOrder(),
                view.active(),
                view.configuration());
    }
}
