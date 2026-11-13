package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfileJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ProfilePersistenceMapper;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class JpaRepositoryAdaptersTest extends IntegrationTestBase {

    @Autowired
    private ProfilePersistenceMapper mapper;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    @Autowired
    private ProcessedEventRepository processedEventRepository;

    @Autowired
    private OutboxMessageJpaRepository outboxRepository;

    @Autowired
    private LinkRepository linkRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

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
        profileRepository.save(profileA);

        assertThat(profileRepository.findByIdAndAccountId(profileA.id(), accountB)).isEmpty();
        assertThat(profileRepository.findByIdAndAccountId(profileA.id(), accountA)).isPresent();
        assertThat(profileRepository.countByAccountId(accountA)).isEqualTo(1L);
    }

    @Test
    void translatesDuplicateUsernameConstraintToUsernameAlreadyTakenException() {
        Profile first = Profile.createPending(new AccountId(UUID.randomUUID()), DisplayName.defaultName());
        first.claimUsername(Username.of("unique_slug"));
        profileRepository.save(first);
        assertThat(profileRepository.existsByUsername(Username.of("unique_slug"))).isTrue();

        Profile second = Profile.createPending(new AccountId(UUID.randomUUID()), DisplayName.defaultName());
        second.claimUsername(Username.of("unique_slug"));

        assertThatThrownBy(() -> profileRepository.save(second))
                .isInstanceOf(UsernameAlreadyTakenException.class);
    }

    @Test
    void createsEntitlementsAndInboxEventsIdempotently() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Entitlements entitlements = Entitlements.basicFor(accountId);

        entitlementsRepository.createIfAbsent(entitlements);
        entitlementsRepository.createIfAbsent(entitlements);

        assertThat(entitlementsRepository.findForUpdate(accountId))
                .contains(entitlements);

        UUID eventId = UUID.randomUUID();
        assertThat(processedEventRepository.existsByEventId(eventId)).isFalse();
        processedEventRepository.markProcessed(eventId, "identity.user.registered");
        processedEventRepository.markProcessed(eventId, "identity.user.registered");
        assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();
    }

    @Test
    void locksOnlyPendingOutboxMessagesUnderMaxAttemptsAndWithinBatchSize() {
        outboxRepository.deleteAll();
        UUID pendingId = saveOutboxRow(0, null);
        saveOutboxRow(5, null); // exhausted maxAttempts
        saveOutboxRow(0, Instant.now()); // already published

        List<OutboxMessageJpaEntity> locked = transactionTemplate.execute(
                status -> outboxRepository.lockPendingBatch(5, 1));

        assertThat(locked).hasSize(1);
        assertThat(locked.getFirst().getId()).isEqualTo(pendingId);
    }

    @Test
    void persistsAndRestoresLinkSubtitleColumn() {
        Profile profile = profileRepository.save(
                Profile.createPending(new AccountId(UUID.randomUUID()), DisplayName.defaultName()));
        ProfileLink link = ProfileLink.create(
                profile.id(),
                LinkTitle.of("Docs"),
                Optional.of("Recurso oficial 1"),
                LinkUrl.of("https://example.com/docs"),
                0);

        linkRepository.save(link);
        ProfileLink loaded = linkRepository.findById(link.id()).orElseThrow();

        assertThat(loaded.subtitle()).contains("Recurso oficial 1");
    }

    private UUID saveOutboxRow(int attempts, Instant publishedAt) {
        UUID id = UUID.randomUUID();
        OutboxMessageJpaEntity entity = new OutboxMessageJpaEntity();
        entity.setId(id);
        entity.setAggregateType("PROFILE");
        entity.setAggregateId(UUID.randomUUID().toString());
        entity.setEventType("profile.created");
        entity.setPayload("{\"ok\":true}");
        entity.setAttempts(attempts);
        entity.setPublishedAt(publishedAt);
        entity.setCreatedAt(Instant.now());
        outboxRepository.save(entity);
        return id;
    }
}
