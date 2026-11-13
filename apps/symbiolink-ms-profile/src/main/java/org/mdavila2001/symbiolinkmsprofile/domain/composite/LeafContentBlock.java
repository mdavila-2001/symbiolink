package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public final class LeafContentBlock implements ContentBlock {

    private final BlockId id;
    private final ProfileId profileId;
    private final Optional<BlockId> parentBlockId;
    private final BlockType type;
    private int sortOrder;
    private boolean active;
    private String configuration;

    public LeafContentBlock(
            BlockId id,
            ProfileId profileId,
            Optional<BlockId> parentBlockId,
            BlockType type,
            int sortOrder,
            boolean active,
            String configuration) {
        this.id = Objects.requireNonNull(id, "BlockId must not be null");
        this.profileId = Objects.requireNonNull(profileId, "ProfileId must not be null");
        this.parentBlockId = Objects.requireNonNull(parentBlockId, "parentBlockId must not be null");
        this.type = Objects.requireNonNull(type, "BlockType must not be null");
        if (type == BlockType.CONTAINER) {
            throw new InvalidBlockException("LeafContentBlock cannot be of CONTAINER type");
        }
        this.sortOrder = sortOrder;
        this.active = active;
        this.configuration = Objects.requireNonNull(configuration, "configuration must not be null");
    }

    @Override
    public BlockId id() {
        return id;
    }

    @Override
    public ProfileId profileId() {
        return profileId;
    }

    @Override
    public Optional<BlockId> parentBlockId() {
        return parentBlockId;
    }

    @Override
    public BlockType type() {
        return type;
    }

    @Override
    public int sortOrder() {
        return sortOrder;
    }

    @Override
    public boolean isActive() {
        return active;
    }

    @Override
    public String configuration() {
        return configuration;
    }

    @Override
    public void validateHierarchy() {
        // Leaf nodes do not contain child blocks.
    }
}
