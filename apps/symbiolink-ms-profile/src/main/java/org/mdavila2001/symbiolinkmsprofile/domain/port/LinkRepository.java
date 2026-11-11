package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.List;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;

public interface LinkRepository {

    ProfileLink save(ProfileLink link);

    Optional<ProfileLink> findById(LinkId id);

    List<ProfileLink> findByProfileId(ProfileId profileId);

    List<ProfileLink> findActiveByProfileId(ProfileId profileId);

    long countActiveByProfileId(ProfileId profileId);

    void delete(LinkId id);
}
