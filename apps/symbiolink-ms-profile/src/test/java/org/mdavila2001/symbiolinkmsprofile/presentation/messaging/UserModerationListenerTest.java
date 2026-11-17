package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SuspendAccountProfilesUseCase;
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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

class UserModerationListenerTest extends IntegrationTestBase {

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

    @Test
    void suspendsAllActiveProfilesIdempotentlyAndReactivatesOnlySuspendedProfiles() {
        UUID accountIdRaw = UUID.randomUUID();
        AccountId accountId = new AccountId(accountIdRaw);

        Profile active1 = createActiveProfile(accountId, "moduser1");
        Profile active2 = createActiveProfile(accountId, "moduser2");
        Profile active3 = createActiveProfile(accountId, "moduser3");
        Profile pendingBeforeModeration = profileRepository.save(
                Profile.createPending(accountId, new DisplayName("Pending Before")));

        UUID suspendEventId = UUID.randomUUID();
        Message suspendMessage = moderationMessage(suspendEventId, "identity.user.suspended", accountIdRaw);

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_SUSPENDED_ROUTING_KEY, suspendMessage);
        rabbitTemplate.send(TOPIC_EXCHANGE, USER_SUSPENDED_ROUTING_KEY, suspendMessage);

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> {
                    assertThat(processedEventRepository.existsByEventId(suspendEventId)).isTrue();
                    assertThat(profileRepository.findById(active1.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.SUSPENDED);
                    assertThat(profileRepository.findById(active2.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.SUSPENDED);
                    assertThat(profileRepository.findById(active3.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.SUSPENDED);
                    assertThat(profileRepository.findById(pendingBeforeModeration.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.PENDING);
                });

        UUID reactivateEventId = UUID.randomUUID();
        Message reactivateMessage = moderationMessage(reactivateEventId, "identity.user.reactivated", accountIdRaw);

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_REACTIVATED_ROUTING_KEY, reactivateMessage);
        rabbitTemplate.send(TOPIC_EXCHANGE, USER_REACTIVATED_ROUTING_KEY, reactivateMessage);

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> {
                    assertThat(processedEventRepository.existsByEventId(reactivateEventId)).isTrue();
                    assertThat(profileRepository.findById(active1.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.ACTIVE);
                    assertThat(profileRepository.findById(active2.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.ACTIVE);
                    assertThat(profileRepository.findById(active3.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.ACTIVE);
                    assertThat(profileRepository.findById(pendingBeforeModeration.id()))
                            .get()
                            .extracting(Profile::status)
                            .isEqualTo(ProfileStatus.PENDING);
                });
    }

    @Test
    void processesModerationForAccountWithoutProfiles() {
        UUID accountIdRaw = UUID.randomUUID();
        UUID suspendEventId = UUID.randomUUID();
        Message suspendMessage = moderationMessage(suspendEventId, "identity.user.suspended", accountIdRaw);

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_SUSPENDED_ROUTING_KEY, suspendMessage);

        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> assertThat(processedEventRepository.existsByEventId(suspendEventId)).isTrue());
    }

    @Test
    void rollsBackInboxAndRoutesToDeadLetterQueueWhenProcessingFails() {
        drainDeadLetterQueue();
        UUID accountIdRaw = UUID.randomUUID();
        AccountId accountId = new AccountId(accountIdRaw);
        Profile active = createActiveProfile(accountId, "rollbackuser");

        UUID eventId = UUID.randomUUID();
        doThrow(new IllegalStateException("Simulated persistence failure"))
                .when(profileRepository)
                .save(any(Profile.class));

        try {
            rabbitTemplate.send(
                    TOPIC_EXCHANGE,
                    USER_SUSPENDED_ROUTING_KEY,
                    moderationMessage(eventId, SuspendAccountProfilesUseCase.EVENT_TYPE, accountIdRaw));

            Awaitility.await()
                    .atMost(TEN_SECONDS)
                    .untilAsserted(() -> {
                        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, 500L);
                        assertThat(deadLettered).isNotNull();
                    });

            assertThat(processedEventRepository.existsByEventId(eventId)).isFalse();
            assertThat(profileRepository.findById(active.id()))
                    .get()
                    .extracting(Profile::status)
                    .isEqualTo(ProfileStatus.ACTIVE);
        } finally {
            org.mockito.Mockito.reset(profileRepository);
        }
    }

    @Test
    void routesMalformedModerationMessageToDeadLetterQueue() {
        drainDeadLetterQueue();
        Message invalidMessage = buildJsonMessage("{\"eventType\":\"identity.user.suspended\"}");

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_SUSPENDED_ROUTING_KEY, invalidMessage);

        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, DLQ_TIMEOUT_MS);
        assertThat(deadLettered).isNotNull();
    }

    private Profile createActiveProfile(AccountId accountId, String username) {
        Profile profile = Profile.createPending(accountId, new DisplayName("User " + username));
        profile.claimUsername(Username.of(username));
        return profileRepository.save(profile);
    }

    private Message moderationMessage(UUID eventId, String eventType, UUID accountId) {
        return buildJsonMessage("""
                {
                  "eventId": "%s",
                  "eventType": "%s",
                  "aggregateId": "%s",
                  "occurredAt": "2026-11-16T22:00:00Z",
                  "payload": {
                    "accountId": "%s",
                    "reason": "ADMIN_MODERATION"
                  }
                }
                """.formatted(eventId, eventType, accountId, accountId));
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
