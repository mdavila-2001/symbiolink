package org.mdavila2001.symbiolinkmsidentity.infrastructure.messaging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.PublishOutboxMessagesUseCase;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EventPublishFailedException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Real broker loaded with infra/rabbitmq/definitions.json: the same topology ms-plan and ms-profile consume. */
class OutboxRelayIntegrationTest extends IntegrationTestBase {

    private static final String PLAN_QUEUE = "plan.user-registered.queue";
    private static final String PROFILE_QUEUE = "profile.user-registered.queue";
    private static final long WAIT_MILLIS = 5_000;

    @Autowired
    private PublishOutboxMessagesUseCase relay;

    @Autowired
    private RabbitEventPublisherAdapter publisher;

    @Autowired
    private RabbitTemplate rabbit;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private JsonMapper json;

    @BeforeEach
    void drainQueues() {
        while (rabbit.receive(PLAN_QUEUE) != null) {
            // draining leftovers from a previous test
        }
        while (rabbit.receive(PROFILE_QUEUE) != null) {
            // draining leftovers from a previous test
        }
    }

    private void register(String email) throws Exception {
        mvc.perform(MockMvcRequestBuilders.post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"s3cret-pass\"}".formatted(email)))
                .andReturn();
    }

    private int pending() {
        return jdbc.sql("SELECT count(*) FROM identity_infra.outbox_messages WHERE published_at IS NULL")
                .query(Integer.class).single();
    }

    @Test
    void relaysARegistrationToBothConsumerQueuesAndMarksItPublished() throws Exception {
        register("relay@symbiolink.io");

        assertThat(relay.publishPendingBatch()).isEqualTo(1);

        Message toPlan = rabbit.receive(PLAN_QUEUE, WAIT_MILLIS);
        Message toProfile = rabbit.receive(PROFILE_QUEUE, WAIT_MILLIS);
        assertThat(toPlan).isNotNull();
        assertThat(toProfile).isNotNull();
        assertThat(toPlan.getBody()).isEqualTo(toProfile.getBody());
        assertThat(pending()).isZero();

        JsonNode envelope = json.readTree(new String(toPlan.getBody(), StandardCharsets.UTF_8));
        assertThat(envelope.get("eventType").asString()).isEqualTo("identity.user.registered");
        assertThat(envelope.get("payload").get("email").asString()).isEqualTo("relay@symbiolink.io");
        assertThat(envelope.get("payload").get("role").asString()).isEqualTo("ROLE_USER");
        assertThat(envelope.get("aggregateId").asString()).isEqualTo(envelope.get("payload").get("accountId").asString());
        assertThat(toPlan.getMessageProperties().getMessageId()).isEqualTo(envelope.get("eventId").asString());
        assertThat(toPlan.getMessageProperties().getContentType()).isEqualTo("application/json");
        assertThat(toPlan.getMessageProperties().getReceivedDeliveryMode().name()).isEqualTo("PERSISTENT");
    }

    @Test
    void anAlreadyPublishedMessageIsNotSentAgain() throws Exception {
        register("once@symbiolink.io");
        relay.publishPendingBatch();
        drainQueues();

        assertThat(relay.publishPendingBatch()).isZero();
        assertThat(rabbit.receive(PLAN_QUEUE, 500)).isNull();
    }

    @Test
    void relaysEveryPendingRegistration() throws Exception {
        register("a@symbiolink.io");
        register("b@symbiolink.io");
        register("c@symbiolink.io");

        assertThat(relay.publishPendingBatch()).isEqualTo(3);

        for (int i = 0; i < 3; i++) {
            assertThat(rabbit.receive(PLAN_QUEUE, WAIT_MILLIS)).isNotNull();
        }
        assertThat(pending()).isZero();
    }

    @Test
    void aMessageNoQueueIsBoundToIsNotMarkedPublishedAndCountsAnAttempt() {
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO identity_infra.outbox_messages (id, aggregate_type, aggregate_id, event_type, payload)
                VALUES (:id, 'Account', 'x', 'identity.unrouted.event', CAST('{}' AS jsonb))
                """).param("id", id).update();

        assertThat(relay.publishPendingBatch()).isZero();

        assertThat(pending()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT attempts FROM identity_infra.outbox_messages WHERE id = :id")
                .param("id", id).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void thePublisherRefusesUnroutableMessagesInsteadOfLosingThemSilently() {
        var unroutable = new OutboxMessage(UUID.randomUUID(), "identity.unrouted.event", "{}", 0);

        assertThatThrownBy(() -> publisher.publish(unroutable)).isInstanceOf(EventPublishFailedException.class);
    }
}
