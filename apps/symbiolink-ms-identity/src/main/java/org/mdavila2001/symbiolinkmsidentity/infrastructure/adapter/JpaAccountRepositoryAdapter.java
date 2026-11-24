package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountPage;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountSearchFilter;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.AccountJpaEntity;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.AccountJpaRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence.IdentityPersistenceMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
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

    @Override
    @Transactional
    public Optional<Account> findByIdForUpdate(AccountId id) {
        return repository.findForUpdateById(id.value()).map(mapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public AccountPage findPage(int page, int size, AccountSearchFilter filter) {
        Sort stableOrder = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.ASC, "id"));
        Pageable pageable = PageRequest.of(page, size, stableOrder);
        Page<AccountJpaEntity> result = repository.findAll(toSpecification(filter), pageable);
        List<Account> items = result.getContent().stream().map(mapper::toDomain).toList();
        return new AccountPage(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    private static Specification<AccountJpaEntity> toSpecification(AccountSearchFilter filter) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            filter.status().ifPresent(status -> predicates.add(cb.equal(root.get("status"), status.name())));
            filter.searchQuery().ifPresent(term -> {
                String pattern = "%" + escapeLike(term.toLowerCase(Locale.ROOT)) + "%";
                Predicate byEmail = cb.like(cb.lower(root.get("email")), pattern, '\\');
                // as(String.class) on a UUID attribute emits no cast and Postgres rejects lower(uuid): str() casts.
                Predicate byId = cb.like(cb.lower(cb.function("str", String.class, root.get("id"))), pattern, '\\');
                predicates.add(cb.or(byEmail, byId));
            });
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escapeLike(String raw) {
        return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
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
