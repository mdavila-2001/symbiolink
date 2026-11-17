package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;

class TemplatePolicyListenerTest extends IntegrationTestBase {

    private static final Duration FIVE_SECONDS = Duration.ofSeconds(5);
    private static final Duration TEN_SECONDS = Duration.ofSeconds(10);
    private static final long DLQ_TIMEOUT_MS = 5000L;

    @Autowired
    private RabbitTemplate rabbitTemplate;

    @Autowired
    @MockitoSpyBean
    private ProfileRepository profileRepository;

    @Autowired
    private ProcessedEventRepository processedEventRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void reassignsActivePendingAndSuspendedProfilesIdempotentlyAndUsesPartialIndex() {
        Profile active = createProfile("themeactive", "neon-cyberpunk", ProfileStatus.ACTIVE);
        Profile pending = createProfile("themepending", "neon-cyberpunk", ProfileStatus.PENDING);
        Profile suspended = createProfile("themesusp", "neon-cyberpunk", ProfileStatus.SUSPENDED);
        Profile unaffected = createProfile("themeother", "dark", ProfileStatus.ACTIVE);

        long activeInitialVersion = active.version();
        long pendingInitialVersion = pending.version();
        long suspendedInitialVersion = suspended.version();

        UUID eventId = UUID.randomUUID();
        Message message = templateDeactivatedMessage(eventId, "neon-cyberpunk", "minimal");

        rabbitTemplate.send(TOPIC_EXCHANGE, TEMPLATE_DEACTIVATED_ROUTING_KEY, message);
        rabbitTemplate.send(TOPIC_EXCHANGE, TEMPLATE_DEACTIVATED_ROUTING_KEY, message);

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> {
                    assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();
                    Profile updatedActive = profileRepository.findById(active.id()).orElseThrow();
                    Profile updatedPending = profileRepository.findById(pending.id()).orElseThrow();
                    Profile updatedSuspended = profileRepository.findById(suspended.id()).orElseThrow();
                    Profile keptOther = profileRepository.findById(unaffected.id()).orElseThrow();

                    assertThat(updatedActive.themeId()).isEqualTo("minimal");
                    assertThat(updatedActive.status()).isEqualTo(ProfileStatus.ACTIVE);
                    assertThat(updatedActive.version()).isEqualTo(activeInitialVersion + 1);

                    assertThat(updatedPending.themeId()).isEqualTo("minimal");
                    assertThat(updatedPending.status()).isEqualTo(ProfileStatus.PENDING);
                    assertThat(updatedPending.version()).isEqualTo(pendingInitialVersion + 1);

                    assertThat(updatedSuspended.themeId()).isEqualTo("minimal");
                    assertThat(updatedSuspended.status()).isEqualTo(ProfileStatus.SUSPENDED);
                    assertThat(updatedSuspended.version()).isEqualTo(suspendedInitialVersion + 1);

                    assertThat(keptOther.themeId()).isEqualTo("dark");
                });

        List<String> planLines = transactionTemplate.execute(status -> {
            jdbcTemplate.execute("SET LOCAL enable_seqscan = off");
            return jdbcTemplate.queryForList(
                    """
                    EXPLAIN (FORMAT TEXT)
                    UPDATE profile_core.profiles
                    SET theme_id = 'minimal'
                    WHERE theme_id = 'neon-cyberpunk' AND status = 'ACTIVE'
                    """,
                    String.class);
        });
        assertThat(String.join("\n", planLines)).contains("idx_profiles_theme_active");
    }

    @Test
    void fallsBackToMinimalWhenFallbackMatchesDeactivatedTemplate() {
        Profile active = createProfile("samefallback", "retro-neon", ProfileStatus.ACTIVE);
        UUID eventId = UUID.randomUUID();

        rabbitTemplate.send(
                TOPIC_EXCHANGE,
                TEMPLATE_DEACTIVATED_ROUTING_KEY,
                templateDeactivatedMessage(eventId, "retro-neon", "retro-neon"));

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> {
                    assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();
                    assertThat(profileRepository.findById(active.id()))
                            .get()
                            .extracting(Profile::themeId)
                            .isEqualTo("minimal");
                });
    }

    @Test
    void rejectsDeactivatingMinimalAndRoutesToDeadLetterQueue() {
        drainDeadLetterQueue();
        Profile minimalProfile = createProfile("minimaluser", "minimal", ProfileStatus.ACTIVE);
        UUID eventId = UUID.randomUUID();

        rabbitTemplate.send(
                TOPIC_EXCHANGE,
                TEMPLATE_DEACTIVATED_ROUTING_KEY,
                templateDeactivatedMessage(eventId, "minimal", "dark"));

        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, DLQ_TIMEOUT_MS);
        assertThat(deadLettered).isNotNull();
        assertThat(processedEventRepository.existsByEventId(eventId)).isFalse();
        assertThat(profileRepository.findById(minimalProfile.id()))
                .get()
                .extracting(Profile::themeId)
                .isEqualTo("minimal");
    }

    @Test
    void rollsBackInboxAndRoutesToDeadLetterQueueWhenReassignmentFails() {
        drainDeadLetterQueue();
        Profile affected = createProfile("failtheme", "legacy-theme", ProfileStatus.ACTIVE);
        UUID eventId = UUID.randomUUID();
        doThrow(new IllegalStateException("Simulated SQL failure"))
                .when(profileRepository)
                .reassignActiveTheme(anyString(), anyString());

        try {
            rabbitTemplate.send(
                    TOPIC_EXCHANGE,
                    TEMPLATE_DEACTIVATED_ROUTING_KEY,
                    templateDeactivatedMessage(eventId, "legacy-theme", "minimal"));

            Awaitility.await()
                    .atMost(TEN_SECONDS)
                    .untilAsserted(() -> {
                        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, 500L);
                        assertThat(deadLettered).isNotNull();
                    });

            assertThat(processedEventRepository.existsByEventId(eventId)).isFalse();
            assertThat(profileRepository.findById(affected.id()))
                    .get()
                    .extracting(Profile::themeId)
                    .isEqualTo("legacy-theme");
        } finally {
            org.mockito.Mockito.reset(profileRepository);
        }
    }

    @Test
    void consumesTemplatePolicyChangedIdempotentlyWithoutDeadLetteringOrMutatingProfiles() {
        drainDeadLetterQueue();
        Profile affected = createProfile("policyuser", "editorial-free", ProfileStatus.ACTIVE);
        UUID eventId = UUID.randomUUID();
        Message policyChanged = buildJsonMessage("""
                {
                  "eventId": "%s",
                  "eventType": "template.policy.changed",
                  "aggregateId": "editorial-free",
                  "occurredAt": "2026-11-17T11:00:00Z",
                  "payload": {
                    "templateId": "editorial-free",
                    "isPremium": true,
                    "active": true,
                    "version": 2
                  }
                }
                """.formatted(eventId));

        rabbitTemplate.send(TOPIC_EXCHANGE, TEMPLATE_POLICY_CHANGED_ROUTING_KEY, policyChanged);
        rabbitTemplate.send(TOPIC_EXCHANGE, TEMPLATE_POLICY_CHANGED_ROUTING_KEY, policyChanged);

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> assertThat(processedEventRepository.existsByEventId(eventId)).isTrue());

        assertThat(rabbitTemplate.receive(DEAD_LETTER_QUEUE, 500L)).isNull();
        assertThat(profileRepository.findById(affected.id()))
                .get()
                .extracting(Profile::themeId)
                .isEqualTo("editorial-free");
    }

    @Test
    void routesMalformedTemplateDeactivatedMessageToDeadLetterQueue() {
        drainDeadLetterQueue();
        Message invalidMessage = buildJsonMessage("{\"eventType\":\"template.deactivated\"}");

        rabbitTemplate.send(TOPIC_EXCHANGE, TEMPLATE_DEACTIVATED_ROUTING_KEY, invalidMessage);

        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, DLQ_TIMEOUT_MS);
        assertThat(deadLettered).isNotNull();
    }

    private Profile createProfile(String username, String themeId, ProfileStatus targetStatus) {
        Profile profile = Profile.createPending(new AccountId(UUID.randomUUID()), new DisplayName("User " + username));
        profile.selectTemplate(themeId);
        if (targetStatus == ProfileStatus.ACTIVE || targetStatus == ProfileStatus.SUSPENDED) {
            profile.claimUsername(Username.of(username));
        }
        if (targetStatus == ProfileStatus.SUSPENDED) {
            profile.suspend();
        }
        Profile saved = profileRepository.save(profile);
        assertThat(saved.status()).isEqualTo(targetStatus);
        return saved;
    }

    private Message templateDeactivatedMessage(UUID eventId, String templateId, String fallbackThemeId) {
        return buildJsonMessage("""
                {
                  "eventId": "%s",
                  "eventType": "template.deactivated",
                  "aggregateId": "%s",
                  "occurredAt": "2026-11-16T22:00:00Z",
                  "payload": {
                    "templateId": "%s",
                    "fallbackThemeId": "%s"
                  }
                }
                """.formatted(eventId, templateId, templateId, fallbackThemeId));
    }

    private Message buildJsonMessage(String json) {
        MessageProperties properties = new MessageProperties();
        properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        return new Message(json.getBytes(StandardCharsets.UTF_8), properties);
    }

    private void drainDeadLetterQueue() {
        while (rabbitTemplate.receive(DEAD_LETTER_QUEUE, 50L) != null) {
            // Drain residual messages from previous tests
        }
    }
}
