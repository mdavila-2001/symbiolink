package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public final class ContainerContentBlock implements ContentBlock {

    private final BlockId id;
    private final ProfileId profileId;
    private final Optional<BlockId> parentBlockId;
    private int sortOrder;
    private boolean active;
    private String configuration;
    private final List<ContentBlock> children;

    public ContainerContentBlock(
            BlockId id,
            ProfileId profileId,
            Optional<BlockId> parentBlockId,
            int sortOrder,
            boolean active,
            String configuration) {
        this.id = Objects.requireNonNull(id, "BlockId must not be null");
        this.profileId = Objects.requireNonNull(profileId, "ProfileId must not be null");
        this.parentBlockId = Objects.requireNonNull(parentBlockId, "parentBlockId must not be null");
        this.sortOrder = sortOrder;
        this.active = active;
        this.configuration = Objects.requireNonNull(configuration, "configuration must not be null");
        this.children = new ArrayList<>();
    }

    public void addChild(ContentBlock child) {
        Objects.requireNonNull(child, "child must not be null");
        if (child.id().equals(this.id)) {
            throw new InvalidBlockException("Container cannot contain itself");
        }
        this.children.add(child);
    }

    public List<ContentBlock> children() {
        return Collections.unmodifiableList(children);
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
        return BlockType.CONTAINER;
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
        for (ContentBlock child : children) {
            if (child.id().equals(this.id)) {
                throw new InvalidBlockException("Cyclic hierarchy detected in container");
            }
            child.validateHierarchy();
        }
    }
}
