package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public final class ContainerContentBlock extends BaseContentBlock {

    private final List<ContentBlock> children;

    public ContainerContentBlock(
            BlockId id,
            ProfileId profileId,
            Optional<BlockId> parentBlockId,
            int sortOrder,
            boolean active,
            String configuration) {
        super(new Identity(id, profileId, parentBlockId), new State(sortOrder, active, configuration));
        this.children = new ArrayList<>();
    }

    public void addChild(ContentBlock child) {
        Objects.requireNonNull(child, "child must not be null");
        if (child.id().equals(this.id())) {
            throw new InvalidBlockException("Container cannot contain itself");
        }
        this.children.add(child);
    }

    public List<ContentBlock> children() {
        return Collections.unmodifiableList(children);
    }

    @Override
    public BlockType type() {
        return BlockType.CONTAINER;
    }

    @Override
    public void validateHierarchy() {
        for (ContentBlock child : children) {
            if (child.id().equals(this.id())) {
                throw new InvalidBlockException("Cyclic hierarchy detected in container");
            }
            child.validateHierarchy();
        }
    }
}
