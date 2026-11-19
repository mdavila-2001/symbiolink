package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

abstract class BaseContentBlock implements ContentBlock {

    private final BlockId id;
    private final ProfileId profileId;
    private final Optional<BlockId> parentBlockId;
    private int sortOrder;
    private boolean active;
    private String configuration;

    protected record Identity(BlockId id, ProfileId profileId, Optional<BlockId> parentBlockId) {
        protected Identity {
            Objects.requireNonNull(id, "BlockId must not be null");
            Objects.requireNonNull(profileId, "ProfileId must not be null");
            Objects.requireNonNull(parentBlockId, "parentBlockId must not be null");
        }
    }

    protected record State(int sortOrder, boolean active, String configuration) {
        protected State {
            Objects.requireNonNull(configuration, "configuration must not be null");
        }
    }

    protected BaseContentBlock(Identity identity, State initialState) {
        Objects.requireNonNull(identity, "Identity must not be null");
        Objects.requireNonNull(initialState, "State must not be null");
        this.id = identity.id();
        this.profileId = identity.profileId();
        this.parentBlockId = identity.parentBlockId();
        this.sortOrder = initialState.sortOrder();
        this.active = initialState.active();
        this.configuration = initialState.configuration();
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
    public void updateConfiguration(String newConfiguration) {
        if (newConfiguration == null || newConfiguration.isBlank()) {
            throw new InvalidBlockException("Block configuration must not be null or blank");
        }
        this.configuration = newConfiguration;
    }

    @Override
    public void updateSortOrder(int newSortOrder) {
        if (newSortOrder < 0) {
            throw new InvalidBlockException("Block sortOrder must not be negative");
        }
        this.sortOrder = newSortOrder;
    }

    @Override
    public void activate() {
        this.active = true;
    }

    @Override
    public void deactivate() {
        this.active = false;
    }
}
