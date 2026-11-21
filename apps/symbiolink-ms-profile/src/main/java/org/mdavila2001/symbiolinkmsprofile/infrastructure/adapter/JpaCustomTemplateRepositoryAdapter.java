package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.util.List;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.CustomTemplateJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.CustomTemplateJpaRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaCustomTemplateRepositoryAdapter implements CustomTemplateRepository {

    private final CustomTemplateJpaRepository jpaRepository;

    public JpaCustomTemplateRepositoryAdapter(CustomTemplateJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    @Transactional
    public CustomTemplate save(CustomTemplate template) {
        CustomTemplateJpaEntity entity = toEntity(template);
        return toDomain(jpaRepository.saveAndFlush(entity));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<CustomTemplate> findByIdAndAccountId(CustomTemplateId id, AccountId accountId) {
        return jpaRepository.findByIdAndAccountId(id.value(), accountId.value()).map(JpaCustomTemplateRepositoryAdapter::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CustomTemplate> findByAccountIdOrderByUpdatedDesc(AccountId accountId) {
        return jpaRepository.findByAccountIdOrderByUpdatedAtDesc(accountId.value()).stream()
                .map(JpaCustomTemplateRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<CustomTemplate> findActiveByAccountIdOrderByUpdatedDesc(AccountId accountId) {
        return jpaRepository.findByAccountIdAndActiveTrueOrderByUpdatedAtDesc(accountId.value()).stream()
                .map(JpaCustomTemplateRepositoryAdapter::toDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public long countActiveByAccountId(AccountId accountId) {
        return jpaRepository.countByAccountIdAndActiveTrue(accountId.value());
    }

    @Override
    @Transactional
    public void deleteByIdAndAccountId(CustomTemplateId id, AccountId accountId) {
        jpaRepository.deleteByIdAndAccountId(id.value(), accountId.value());
    }

    private static CustomTemplateJpaEntity toEntity(CustomTemplate template) {
        CustomTemplateJpaEntity entity = new CustomTemplateJpaEntity();
        entity.setId(template.id().value());
        entity.setAccountId(template.accountId().value());
        entity.setName(template.name());
        entity.setBaseTemplateId(template.baseTemplateId());
        entity.setTokens(template.tokensJson());
        entity.setActive(template.isActive());
        entity.setCreatedAt(template.createdAt());
        entity.setUpdatedAt(template.updatedAt());
        return entity;
    }

    private static CustomTemplate toDomain(CustomTemplateJpaEntity entity) {
        return CustomTemplate.restore(
                new CustomTemplateId(entity.getId()),
                new AccountId(entity.getAccountId()),
                entity.getName(),
                entity.getBaseTemplateId(),
                entity.getTokens(),
                entity.isActive(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
