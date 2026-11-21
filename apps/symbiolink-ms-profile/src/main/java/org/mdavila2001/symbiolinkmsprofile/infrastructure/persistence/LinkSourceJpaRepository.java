package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LinkSourceJpaRepository extends JpaRepository<LinkSourceJpaEntity, UUID> {

    List<LinkSourceJpaEntity> findAllByOrderBySortOrderAscNameAsc();

    List<LinkSourceJpaEntity> findAllByActiveTrueOrderBySortOrderAscNameAsc();

    Optional<LinkSourceJpaEntity> findByCode(String code);
}
