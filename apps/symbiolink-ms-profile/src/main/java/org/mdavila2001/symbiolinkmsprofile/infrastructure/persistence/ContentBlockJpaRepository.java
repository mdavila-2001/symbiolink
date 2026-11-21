package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentBlockJpaRepository extends JpaRepository<ContentBlockJpaEntity, UUID> {

    List<ContentBlockJpaEntity> findByProfileIdOrderBySortOrderAsc(UUID profileId);

    List<ContentBlockJpaEntity> findByProfileIdAndTypeOrderBySortOrderAsc(UUID profileId, String type);

    List<ContentBlockJpaEntity> findByTypeAndActiveTrue(String type);
}
