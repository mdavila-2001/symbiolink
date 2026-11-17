package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProfileJpaRepository extends JpaRepository<ProfileJpaEntity, UUID> {

    Optional<ProfileJpaEntity> findByIdAndAccountId(UUID id, UUID accountId);

    Optional<ProfileJpaEntity> findByUsername(String username);

    java.util.List<ProfileJpaEntity> findByAccountId(UUID accountId);

    long countByAccountId(UUID accountId);

    boolean existsByUsername(String username);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            value = """
                    UPDATE profile_core.profiles
                    SET theme_id = :fallbackThemeId,
                        updated_at = CURRENT_TIMESTAMP,
                        version = version + 1
                    WHERE theme_id = :templateId
                      AND status = 'ACTIVE'
                    """,
            nativeQuery = true)
    int reassignActiveTheme(
            @Param("templateId") String templateId,
            @Param("fallbackThemeId") String fallbackThemeId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            value = """
                    UPDATE profile_core.profiles
                    SET theme_id = :fallbackThemeId,
                        updated_at = CURRENT_TIMESTAMP,
                        version = version + 1
                    WHERE theme_id = :templateId
                      AND status IN ('PENDING', 'SUSPENDED')
                    """,
            nativeQuery = true)
    int reassignInactiveTheme(
            @Param("templateId") String templateId,
            @Param("fallbackThemeId") String fallbackThemeId);
}
