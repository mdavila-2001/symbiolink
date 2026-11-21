package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ContentBlockJpaRepository extends JpaRepository<ContentBlockJpaEntity, UUID> {

    List<ContentBlockJpaEntity> findByProfileIdOrderBySortOrderAsc(UUID profileId);

    List<ContentBlockJpaEntity> findByProfileIdAndTypeOrderBySortOrderAsc(UUID profileId, String type);

    /** Uses the partial GIN index idx_blocks_socials_gin; {@code probe} is {"socialLinks":[{"id":"<uuid>"}]}. */
    @Query(value = "SELECT * FROM profile_core.content_blocks "
            + "WHERE type = 'SOCIALS_GROUP' AND configuration @> CAST(:probe AS jsonb)", nativeQuery = true)
    List<ContentBlockJpaEntity> findSocialGroupsByProbe(@Param("probe") String probe);
}
