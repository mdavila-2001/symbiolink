package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfileJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfileJpaRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfilePersistenceMapper;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;

class JpaRepositoryAdaptersTest extends IntegrationTestBase {

    @Autowired
    private ProfilePersistenceMapper mapper;

    @Autowired
    private ProfileJpaRepository profileJpaRepository;

    @Test
    void mapsPendingAndActiveProfileBetweenDomainAndJpaEntity() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile pending = Profile.createPending(accountId, new DisplayName("Seba Studio"));

        ProfileJpaEntity pendingEntity = mapper.toNewEntity(pending);
        pendingEntity.setVersion(0L);
        Profile restoredPending = mapper.toDomain(pendingEntity);

        assertThat(restoredPending.id()).isEqualTo(pending.id());
        assertThat(restoredPending.accountId()).isEqualTo(accountId);
        assertThat(restoredPending.displayName().value()).isEqualTo("Seba Studio");
        assertThat(restoredPending.status()).isEqualTo(ProfileStatus.PENDING);
        assertThat(restoredPending.username()).isEmpty();

        restoredPending.claimUsername(Username.of("seba_studio"));
        mapper.applyToEntity(restoredPending, pendingEntity, pendingEntity.getUpdatedAt());
        pendingEntity.setVersion(1L);
        Profile restoredActive = mapper.toDomain(pendingEntity);

        assertThat(restoredActive.status()).isEqualTo(ProfileStatus.ACTIVE);
        assertThat(restoredActive.username()).contains(Username.of("seba_studio"));
        assertThat(restoredActive.version()).isEqualTo(1L);
    }

    @Test
    void returnsEmptyWhenQueryingProfileOfAccountAWithAccountB() {
        AccountId accountA = new AccountId(UUID.randomUUID());
        AccountId accountB = new AccountId(UUID.randomUUID());
        Profile profileA = Profile.createPending(accountA, DisplayName.defaultName());
        profileJpaRepository.saveAndFlush(mapper.toNewEntity(profileA));

        assertThat(profileJpaRepository.findByIdAndAccountId(profileA.id().value(), accountB.value()))
                .isEmpty();
        assertThat(profileJpaRepository.findByIdAndAccountId(profileA.id().value(), accountA.value()))
                .isPresent();
    }
}
