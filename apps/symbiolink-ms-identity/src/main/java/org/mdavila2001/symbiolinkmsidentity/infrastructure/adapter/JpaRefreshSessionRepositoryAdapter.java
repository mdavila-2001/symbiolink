package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import java.time.Instant;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.IdentityPersistenceMapper;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.RefreshSessionJpaEntity;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.RefreshSessionJpaRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaRefreshSessionRepositoryAdapter implements RefreshSessionRepository {

    private final RefreshSessionJpaRepository repository;
    private final IdentityPersistenceMapper mapper;

    public JpaRefreshSessionRepositoryAdapter(
            RefreshSessionJpaRepository repository, IdentityPersistenceMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public RefreshSession save(RefreshSession session) {
        return mapper.toDomain(repository.saveAndFlush(entityFor(session)));
    }

    @Override
    @Transactional
    public Optional<RefreshSession> findByTokenHashForUpdate(RefreshTokenHash tokenHash) {
        return repository.findByTokenHash(tokenHash.value()).map(mapper::toDomain);
    }

    @Override
    @Transactional
    public int revokeAllActive(AccountId accountId, Instant now) {
        return repository.revokeAllActive(accountId.value(), now);
    }

    private RefreshSessionJpaEntity entityFor(RefreshSession session) {
        return repository.findById(session.id().value())
                .map(existing -> update(existing, session))
                .orElseGet(() -> mapper.toNewEntity(session));
    }

    private RefreshSessionJpaEntity update(RefreshSessionJpaEntity existing, RefreshSession session) {
        mapper.applyTo(existing, session);
        return existing;
    }
}
