package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProfileJpaRepository extends JpaRepository<ProfileJpaEntity, UUID> {

    Optional<ProfileJpaEntity> findByIdAndAccountId(UUID id, UUID accountId);

    Optional<ProfileJpaEntity> findByUsername(String username);

    java.util.List<ProfileJpaEntity> findByAccountId(UUID accountId);

    long countByAccountId(UUID accountId);

    boolean existsByUsername(String username);
}
