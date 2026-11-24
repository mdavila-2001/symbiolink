package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.time.Instant;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfileJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfileJpaRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfilePersistenceMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaProfileRepositoryAdapter implements ProfileRepository {

    private final ProfileJpaRepository jpaRepository;
    private final ProfilePersistenceMapper mapper;

    public JpaProfileRepositoryAdapter(
            ProfileJpaRepository jpaRepository,
            ProfilePersistenceMapper mapper) {
        this.jpaRepository = jpaRepository;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public Profile save(Profile profile) {
        ProfileJpaEntity entity = resolveEntityToSave(profile);
        try {
            ProfileJpaEntity saved = jpaRepository.saveAndFlush(entity);
            return mapper.toDomain(saved);
        } catch (DataIntegrityViolationException ex) {
            throw translateDuplicateUsername(profile, ex);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Profile> findById(ProfileId id) {
        return jpaRepository.findById(id.value()).map(mapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Profile> findByIdAndAccountId(ProfileId id, AccountId accountId) {
        return jpaRepository
                .findByIdAndAccountId(id.value(), accountId.value())
                .map(mapper::toDomain);
    }

    @Override
    @Transactional
    public Optional<Profile> findByIdAndAccountIdForUpdate(ProfileId id, AccountId accountId) {
        return jpaRepository
                .findByIdAndAccountIdForUpdate(id.value(), accountId.value())
                .map(mapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Profile> findByUsername(Username username) {
        return jpaRepository.findByUsername(username.value()).map(mapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public java.util.List<Profile> findByAccountId(AccountId accountId) {
        return jpaRepository.findByAccountId(accountId.value()).stream()
                .map(mapper::toDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public long countByAccountId(AccountId accountId) {
        return jpaRepository.countByAccountId(accountId.value());
    }

    @Override
    @Transactional(readOnly = true)
    public boolean existsByUsername(Username username) {
        return jpaRepository.existsByUsername(username.value());
    }

    @Override
    @Transactional
    public int reassignActiveTheme(String deactivatedTemplateId, String fallbackThemeId) {
        return jpaRepository.reassignActiveTheme(deactivatedTemplateId, fallbackThemeId);
    }

    @Override
    @Transactional
    public int reassignInactiveTheme(String deactivatedTemplateId, String fallbackThemeId) {
        return jpaRepository.reassignInactiveTheme(deactivatedTemplateId, fallbackThemeId);
    }

    private ProfileJpaEntity resolveEntityToSave(Profile profile) {
        Optional<ProfileJpaEntity> existing = jpaRepository.findByIdAndAccountId(
                profile.id().value(), profile.accountId().value());
        if (existing.isPresent()) {
            ProfileJpaEntity managed = existing.orElseThrow();
            mapper.applyToEntity(profile, managed, Instant.now());
            return managed;
        }
        return mapper.toNewEntity(profile);
    }

    private RuntimeException translateDuplicateUsername(
            Profile profile,
            DataIntegrityViolationException ex) {
        Optional<Username> username = profile.username();
        if (username.isPresent()) {
            return new UsernameAlreadyTakenException(username.orElseThrow());
        }
        return ex;
    }
}
