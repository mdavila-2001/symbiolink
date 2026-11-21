package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;

public interface ContentBlockRepository {

    ContentBlock save(ContentBlock block);

    Optional<ContentBlock> findById(BlockId id);

    List<ContentBlock> findByProfileId(ProfileId profileId);

    List<ContentBlock> findByProfileIdAndType(ProfileId profileId, BlockType type);

    /** SOCIALS_GROUP blocks (any profile, active or not) whose stored list contains this social link id. */
    List<ContentBlock> findSocialGroupsContaining(UUID socialId);

    void delete(BlockId id);
}
