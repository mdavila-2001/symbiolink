package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.AccountJpaEntity;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.AccountJpaRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.IdentityPersistenceMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaAccountRepositoryAdapter implements AccountRepository {

    private final AccountJpaRepository repository;
    private final IdentityPersistenceMapper mapper;

    public JpaAccountRepositoryAdapter(AccountJpaRepository repository, IdentityPersistenceMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean existsByEmail(Email email) {
        return repository.existsByEmail(email.value());
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Account> findById(AccountId id) {
        return repository.findById(id.value()).map(mapper::toDomain);
    }

    @Override
    @Transactional
    public Account save(Account account) {
        try {
            return mapper.toDomain(repository.saveAndFlush(entityFor(account)));
        } catch (DataIntegrityViolationException duplicate) {
            throw new EmailAlreadyExistsException();
        }
    }

    @Override
    @Transactional
    public Optional<Account> findByEmailForUpdate(Email email) {
        return repository.findByEmail(email.value()).map(mapper::toDomain);
    }

    private AccountJpaEntity entityFor(Account account) {
        return repository.findById(account.id().value())
                .map(existing -> update(existing, account))
                .orElseGet(() -> mapper.toNewEntity(account));
    }

    private AccountJpaEntity update(AccountJpaEntity existing, Account account) {
        mapper.applyTo(existing, account);
        return existing;
    }
}
