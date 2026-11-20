package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public final class LeafContentBlock extends BaseContentBlock {

    private final BlockType type;

    public LeafContentBlock(
            BlockId id,
            ProfileId profileId,
            Optional<BlockId> parentBlockId,
            BlockType type,
            int sortOrder,
            boolean active,
            String configuration) {
        super(new Identity(id, profileId, parentBlockId), new State(sortOrder, active, configuration));
        this.type = Objects.requireNonNull(type, "BlockType must not be null");
        if (type == BlockType.CONTAINER) {
            throw new InvalidBlockException("LeafContentBlock cannot be of CONTAINER type");
        }
    }

    @Override
    public BlockType type() {
        return type;
    }

    @Override
    public void validateHierarchy() {
        // Leaf nodes do not contain child blocks.
    }
}
