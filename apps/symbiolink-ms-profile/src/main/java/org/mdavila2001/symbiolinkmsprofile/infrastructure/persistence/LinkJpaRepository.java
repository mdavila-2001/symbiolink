package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LinkJpaRepository extends JpaRepository<LinkJpaEntity, UUID> {

    List<LinkJpaEntity> findByProfileIdOrderBySortOrderAsc(UUID profileId);

    List<LinkJpaEntity> findByProfileIdAndActiveTrueOrderBySortOrderAsc(UUID profileId);

    long countByProfileIdAndActiveTrue(UUID profileId);
}
