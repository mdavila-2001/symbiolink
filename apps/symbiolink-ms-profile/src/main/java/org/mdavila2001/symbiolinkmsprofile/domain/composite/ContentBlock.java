package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public interface ContentBlock {

    BlockId id();

    ProfileId profileId();

    Optional<BlockId> parentBlockId();

    BlockType type();

    int sortOrder();

    boolean isActive();

    String configuration();

    void updateConfiguration(String configuration);

    void updateSortOrder(int sortOrder);

    void activate();

    void deactivate();

    void validateHierarchy();
}
