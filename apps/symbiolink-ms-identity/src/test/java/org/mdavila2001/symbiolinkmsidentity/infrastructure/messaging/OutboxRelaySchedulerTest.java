package org.mdavila2001.symbiolinkmsidentity.infrastructure.messaging;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

@TestPropertySource(properties = {"outbox.relay.enabled=true", "outbox.relay.fixed-delay=200ms"})
class OutboxRelaySchedulerTest extends IntegrationTestBase {

    @Autowired
    private JdbcClient jdbc;

    @Test
    void theScheduledRelayDrainsTheOutboxWithoutAnyoneCallingIt() throws Exception {
        mvc.perform(MockMvcRequestBuilders.post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"timer@symbiolink.io\",\"password\":\"s3cret-pass\"}")).andReturn();

        Awaitility.await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(
                jdbc.sql("SELECT count(*) FROM identity_infra.outbox_messages WHERE published_at IS NOT NULL")
                        .query(Integer.class).single()).isEqualTo(1));
    }
}
