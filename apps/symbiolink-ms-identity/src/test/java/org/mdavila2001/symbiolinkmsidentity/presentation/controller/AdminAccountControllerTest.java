package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.PublishOutboxMessagesUseCase;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.config.GatewayIdentityFilter;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class AdminAccountControllerTest extends IntegrationTestBase {

    private static final String MODERATION_QUEUE = "profile.user-moderation.queue";
    private static final String REDIS_BLOCKED_PREFIX = "jwt:account:blocked:";
    private static final String USERS_PATH = "/api/v1/admin/users";
    private static final String SUSPEND_PATH = "/api/v1/admin/users/{id}/suspend";
    private static final String REACTIVATE_PATH = "/api/v1/admin/users/{id}/reactivate";
    private static final Instant NOW = Instant.parse("2026-11-16T12:00:00Z");

    @Autowired
    private AccountRepository accounts;

    @Autowired
    private StringRedisTemplate redis;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private RabbitTemplate rabbit;

    @Autowired
    private PublishOutboxMessagesUseCase outboxRelay;

    @Autowired
    private JsonMapper json;

    private UUID adminId;
    private UUID targetId;

    @BeforeEach
    void setUp() {
        adminId = UUID.randomUUID();
        targetId = UUID.randomUUID();
        while (rabbit.receive(MODERATION_QUEUE) != null) {
            // drain moderation queue
        }
    }

    private Account createAccount(UUID id, String email, AccountStatus status) {
        Account account = new Account(
                new AccountId(id),
                Email.of(email),
                new PasswordHash("$argon2id$test-hash"),
                org.mdavila2001.symbiolinkmsidentity.domain.model.Role.ROLE_USER,
                status,
                org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts.none(),
                NOW);
        return accounts.save(account);
    }

    private ResultActions performSuspend(UUID callerId, String role, Object targetPathId) throws Exception {
        var request = patch(SUSPEND_PATH, targetPathId).contentType(MediaType.APPLICATION_JSON);
        if (callerId != null) {
            request.header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, callerId.toString());
        }
        if (role != null) {
            request.header(GatewayIdentityFilter.ROLE_HEADER, role);
        }
        return mvc.perform(request);
    }

    private ResultActions performReactivate(UUID callerId, String role, Object targetPathId) throws Exception {
        var request = patch(REACTIVATE_PATH, targetPathId).contentType(MediaType.APPLICATION_JSON);
        if (callerId != null) {
            request.header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, callerId.toString());
        }
        if (role != null) {
            request.header(GatewayIdentityFilter.ROLE_HEADER, role);
        }
        return mvc.perform(request);
    }

    @Test
    void adminCanSuspendActiveAccountAndPersistsStateOutboxAndRedisBlock() throws Exception {
        createAccount(targetId, "target@symbiolink.io", AccountStatus.ACTIVE);

        performSuspend(adminId, "ROLE_ADMIN", targetId)
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.accountId").value(targetId.toString()))
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        String dbStatus = jdbc.sql("SELECT status FROM identity_core.accounts WHERE id = :id")
                .param("id", targetId).query(String.class).single();
        assertThat(dbStatus).isEqualTo("SUSPENDED");

        int outboxCount = jdbc.sql("""
                SELECT count(*) FROM identity_infra.outbox_messages
                WHERE aggregate_id = :id AND event_type = 'identity.user.suspended'
                """).param("id", targetId.toString()).query(Integer.class).single();
        assertThat(outboxCount).isEqualTo(1);

        String redisKey = REDIS_BLOCKED_PREFIX + targetId;
        assertThat(redis.hasKey(redisKey)).isTrue();
        Long ttl = redis.getExpire(redisKey);
        assertThat(ttl).isPositive().isLessThanOrEqualTo(900);
    }

    @Test
    void adminCanReactivateSuspendedAccountAndRemovesRedisBlock() throws Exception {
        createAccount(targetId, "reactivate@symbiolink.io", AccountStatus.SUSPENDED);
        String redisKey = REDIS_BLOCKED_PREFIX + targetId;
        redis.opsForValue().set(redisKey, "1");

        performReactivate(adminId, "ROLE_ADMIN", targetId)
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.accountId").value(targetId.toString()))
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        String dbStatus = jdbc.sql("SELECT status FROM identity_core.accounts WHERE id = :id")
                .param("id", targetId).query(String.class).single();
        assertThat(dbStatus).isEqualTo("ACTIVE");

        int outboxCount = jdbc.sql("""
                SELECT count(*) FROM identity_infra.outbox_messages
                WHERE aggregate_id = :id AND event_type = 'identity.user.reactivated'
                """).param("id", targetId.toString()).query(Integer.class).single();
        assertThat(outboxCount).isEqualTo(1);

        assertThat(redis.hasKey(redisKey)).isFalse();
    }

    @Test
    void regularUserIsRejectedWithForbiddenRfc9457() throws Exception {
        createAccount(targetId, "target2@symbiolink.io", AccountStatus.ACTIVE);

        performSuspend(adminId, "ROLE_USER", targetId)
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_FORBIDDEN_403"))
                .andExpect(jsonPath("$.status").value(403));

        performReactivate(adminId, "ROLE_USER", targetId)
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_FORBIDDEN_403"))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void unauthenticatedRequestIsRejectedWithUnauthenticatedRfc9457() throws Exception {
        performSuspend(null, null, targetId)
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"))
                .andExpect(jsonPath("$.status").value(401));

        performReactivate(null, null, targetId)
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"))
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void invalidUuidPathIsRejectedWithValidationErrorRfc9457() throws Exception {
        performSuspend(adminId, "ROLE_ADMIN", "not-a-valid-uuid")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"))
                .andExpect(jsonPath("$.status").value(422));

        performReactivate(adminId, "ROLE_ADMIN", "not-a-valid-uuid")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"))
                .andExpect(jsonPath("$.status").value(422));
    }

    @Test
    void selfSuspensionIsRejectedWithCannotSuspendSelfRfc9457() throws Exception {
        createAccount(adminId, "admin@symbiolink.io", AccountStatus.ACTIVE);

        performSuspend(adminId, "ROLE_ADMIN", adminId)
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_CANNOT_SUSPEND_SELF_409"))
                .andExpect(jsonPath("$.status").value(409));

        assertThat(redis.hasKey(REDIS_BLOCKED_PREFIX + adminId)).isFalse();
    }

    @Test
    void nonexistentAccountIsRejectedWithAccountNotFoundRfc9457() throws Exception {
        UUID nonexistent = UUID.randomUUID();

        performSuspend(adminId, "ROLE_ADMIN", nonexistent)
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_ACCOUNT_NOT_FOUND_404"))
                .andExpect(jsonPath("$.status").value(404));

        performReactivate(adminId, "ROLE_ADMIN", nonexistent)
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_ACCOUNT_NOT_FOUND_404"))
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void repeatedSuspensionAndReactivationAreIdempotentWithoutDuplicateOutboxEvents() throws Exception {
        createAccount(targetId, "idempotent@symbiolink.io", AccountStatus.ACTIVE);

        performSuspend(adminId, "ROLE_ADMIN", targetId).andExpect(status().isOk());
        performSuspend(adminId, "ROLE_ADMIN", targetId).andExpect(status().isOk());

        int suspendEvents = jdbc.sql("""
                SELECT count(*) FROM identity_infra.outbox_messages
                WHERE aggregate_id = :id AND event_type = 'identity.user.suspended'
                """).param("id", targetId.toString()).query(Integer.class).single();
        assertThat(suspendEvents).isEqualTo(1);

        performReactivate(adminId, "ROLE_ADMIN", targetId).andExpect(status().isOk());
        performReactivate(adminId, "ROLE_ADMIN", targetId).andExpect(status().isOk());

        int reactivateEvents = jdbc.sql("""
                SELECT count(*) FROM identity_infra.outbox_messages
                WHERE aggregate_id = :id AND event_type = 'identity.user.reactivated'
                """).param("id", targetId.toString()).query(Integer.class).single();
        assertThat(reactivateEvents).isEqualTo(1);
    }

    @Test
    void relaysModerationEventToRabbitMqQueueWithExpectedEnvelope() throws Exception {
        createAccount(targetId, "relay-test@symbiolink.io", AccountStatus.ACTIVE);

        performSuspend(adminId, "ROLE_ADMIN", targetId).andExpect(status().isOk());

        int published = outboxRelay.publishPendingBatch();
        assertThat(published).isPositive();

        Message message = rabbit.receive(MODERATION_QUEUE, 5000);
        assertThat(message).isNotNull();

        JsonNode envelope = json.readTree(new String(message.getBody(), StandardCharsets.UTF_8));
        assertThat(envelope.get("eventType").asString()).isEqualTo("identity.user.suspended");
        assertThat(envelope.get("aggregateId").asString()).isEqualTo(targetId.toString());
        assertThat(envelope.get("payload").get("accountId").asString()).isEqualTo(targetId.toString());
        assertThat(envelope.get("payload").get("reason").asString()).isEqualTo("ADMIN_MODERATION");
        assertThat(envelope.get("occurredAt")).isNotNull();
    }

    private ResultActions performList(UUID callerId, String role, String query) throws Exception {
        var request = get(USERS_PATH + query).accept(MediaType.APPLICATION_JSON);
        if (callerId != null) {
            request.header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, callerId.toString());
        }
        if (role != null) {
            request.header(GatewayIdentityFilter.ROLE_HEADER, role);
        }
        return mvc.perform(request);
    }

    @Test
    void adminCanListAccountsWithMaskedEmailsAndNoSensitiveFields() throws Exception {
        createAccount(targetId, "user@domain.com", AccountStatus.ACTIVE);

        performList(adminId, "ROLE_ADMIN", "")
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.items[0].accountId").value(targetId.toString()))
                .andExpect(jsonPath("$.items[0].maskedEmail").value("u***r@domain.com"))
                .andExpect(jsonPath("$.items[0].role").value("ROLE_USER"))
                .andExpect(jsonPath("$.items[0].status").value("ACTIVE"))
                .andExpect(jsonPath("$.items[0].createdAt").isNotEmpty())
                .andExpect(jsonPath("$.items[0].email").doesNotExist())
                .andExpect(jsonPath("$.items[0].password").doesNotExist())
                .andExpect(jsonPath("$.items[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.items[0].attempts").doesNotExist())
                .andExpect(jsonPath("$.items[0].lockedUntil").doesNotExist());
    }

    @Test
    void adminListSupportsStablePaginationAcrossPages() throws Exception {
        UUID firstId = UUID.fromString("00000000-0000-4000-8000-000000000001");
        UUID secondId = UUID.fromString("00000000-0000-4000-8000-000000000002");
        UUID thirdId = UUID.fromString("00000000-0000-4000-8000-000000000003");
        accounts.save(new Account(
                new AccountId(firstId), Email.of("first@symbiolink.io"), new PasswordHash("$argon2id$1"),
                org.mdavila2001.symbiolinkmsidentity.domain.model.Role.ROLE_USER, AccountStatus.ACTIVE,
                org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts.none(), NOW.minusSeconds(100)));
        accounts.save(new Account(
                new AccountId(secondId), Email.of("second@symbiolink.io"), new PasswordHash("$argon2id$2"),
                org.mdavila2001.symbiolinkmsidentity.domain.model.Role.ROLE_USER, AccountStatus.ACTIVE,
                org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts.none(), NOW));
        accounts.save(new Account(
                new AccountId(thirdId), Email.of("third@symbiolink.io"), new PasswordHash("$argon2id$3"),
                org.mdavila2001.symbiolinkmsidentity.domain.model.Role.ROLE_USER, AccountStatus.SUSPENDED,
                org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts.none(), NOW));

        performList(adminId, "ROLE_ADMIN", "?page=0&size=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].accountId").value(secondId.toString()))
                .andExpect(jsonPath("$.items[1].accountId").value(thirdId.toString()));

        performList(adminId, "ROLE_ADMIN", "?page=1&size=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].accountId").value(firstId.toString()));
    }

    @Test
    void adminListReturnsEmptyPageWhenNoAccountsExist() throws Exception {
        performList(adminId, "ROLE_ADMIN", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0));
    }

    @Test
    void listAccountsRejectsRegularUserAndUnauthenticatedCaller() throws Exception {
        performList(adminId, "ROLE_USER", "")
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_FORBIDDEN_403"));

        performList(null, null, "")
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));
    }

    @Test
    void listAccountsRejectsInvalidPaginationParametersWith422() throws Exception {
        performList(adminId, "ROLE_ADMIN", "?page=-1")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        performList(adminId, "ROLE_ADMIN", "?size=0")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        performList(adminId, "ROLE_ADMIN", "?size=101")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        performList(adminId, "ROLE_ADMIN", "?page=abc")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        performList(adminId, "ROLE_ADMIN", "?status=UNKNOWN")
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    @Test
    void adminListSupportsSearchByEmailAndStatusFilter() throws Exception {
        createAccount(UUID.randomUUID(), "alice@symbiolink.io", AccountStatus.ACTIVE);
        createAccount(UUID.randomUUID(), "bob@symbiolink.io", AccountStatus.SUSPENDED);
        createAccount(UUID.randomUUID(), "alice.suspended@symbiolink.io", AccountStatus.SUSPENDED);

        performList(adminId, "ROLE_ADMIN", "?q=ALICE&status=SUSPENDED")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].maskedEmail").value("a***d@symbiolink.io"))
                .andExpect(jsonPath("$.items[0].status").value("SUSPENDED"));
    }
}
