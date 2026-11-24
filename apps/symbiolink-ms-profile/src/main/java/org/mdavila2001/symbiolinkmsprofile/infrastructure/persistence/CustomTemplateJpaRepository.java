package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomTemplateJpaRepository extends JpaRepository<CustomTemplateJpaEntity, UUID> {

    Optional<CustomTemplateJpaEntity> findByIdAndAccountId(UUID id, UUID accountId);

    List<CustomTemplateJpaEntity> findByAccountIdOrderByUpdatedAtDesc(UUID accountId);

    List<CustomTemplateJpaEntity> findByAccountIdAndActiveTrueOrderByUpdatedAtDesc(UUID accountId);

    long countByAccountIdAndActiveTrue(UUID accountId);

    void deleteByIdAndAccountId(UUID id, UUID accountId);
}
