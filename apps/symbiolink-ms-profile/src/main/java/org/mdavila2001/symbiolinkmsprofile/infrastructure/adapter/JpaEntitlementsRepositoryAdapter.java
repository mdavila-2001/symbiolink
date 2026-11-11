package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.EntitlementsProjectionJpaRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfilePersistenceMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaEntitlementsRepositoryAdapter implements EntitlementsRepository {

    private final EntitlementsProjectionJpaRepository jpaRepository;
    private final ProfilePersistenceMapper mapper;

    public JpaEntitlementsRepositoryAdapter(
            EntitlementsProjectionJpaRepository jpaRepository,
            ProfilePersistenceMapper mapper) {
        this.jpaRepository = jpaRepository;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public Optional<Entitlements> findForUpdate(AccountId accountId) {
        return jpaRepository
                .findByAccountIdForUpdate(accountId.value())
                .map(mapper::toDomain);
    }

    @Override
    @Transactional
    public void save(Entitlements entitlements) {
        var entity = jpaRepository.findById(entitlements.accountId().value())
                .orElseGet(() -> {
                    var e = new org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.EntitlementsProjectionJpaEntity();
                    e.setAccountId(entitlements.accountId().value());
                    return e;
                });
        entity.setMaxProfiles(entitlements.maxProfiles());
        entity.setMaxActiveLinks(entitlements.maxActiveLinks());
        jpaRepository.save(entity);
    }

    @Override
    @Transactional
    public void createIfAbsent(Entitlements entitlements) {
        jpaRepository.insertBasicIfAbsent(
                entitlements.accountId().value(),
                entitlements.maxProfiles(),
                entitlements.maxActiveLinks());
    }
}
