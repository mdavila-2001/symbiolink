package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EntitlementsProjectionJpaRepository
        extends JpaRepository<EntitlementsProjectionJpaEntity, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM EntitlementsProjectionJpaEntity e WHERE e.accountId = :accountId")
    Optional<EntitlementsProjectionJpaEntity> findByAccountIdForUpdate(
            @Param("accountId") UUID accountId);

    @Modifying
    @Query(
            value = """
                    INSERT INTO profile_core.entitlements_projections
                        (account_id, tier, max_profiles, max_active_links, max_custom_templates, updated_at)
                    VALUES (:accountId, 'BASICO', :maxProfiles, :maxActiveLinks, 0, CURRENT_TIMESTAMP)
                    ON CONFLICT (account_id) DO NOTHING
                    """,
            nativeQuery = true)
    int insertBasicIfAbsent(
            @Param("accountId") UUID accountId,
            @Param("maxProfiles") int maxProfiles,
            @Param("maxActiveLinks") int maxActiveLinks);
}
