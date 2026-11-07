package org.mdavila2001.symbiolinkmsidentity.support;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Full application against real Postgres (official DDL, DML-only role), RabbitMQ (official topology) and
 * Redis. Skipped, not failed, when Docker is unavailable.
 */
@SpringBootTest
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
public abstract class IntegrationTestBase {

    private static final String[] TABLES_IN_DELETE_ORDER = {
        "identity_infra.outbox_messages", "identity_infra.inbox_events",
        "identity_core.refresh_sessions", "identity_core.accounts"
    };

    @DynamicPropertySource
    static void registerInfrastructure(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> TestInfrastructure.postgres().getJdbcUrl());
        registry.add("spring.datasource.username", () -> TestInfrastructure.APP_ROLE);
        registry.add("spring.datasource.password", () -> TestInfrastructure.APP_ROLE_PASSWORD);
        registry.add("spring.rabbitmq.host", () -> TestInfrastructure.rabbitmq().getHost());
        registry.add("spring.rabbitmq.port", () -> TestInfrastructure.rabbitmq().getAmqpPort());
        registry.add("spring.rabbitmq.username", () -> TestInfrastructure.BROKER_USER);
        registry.add("spring.rabbitmq.password", () -> TestInfrastructure.BROKER_PASSWORD);
        registry.add("spring.rabbitmq.virtual-host", () -> TestInfrastructure.BROKER_VHOST);
        registry.add("spring.data.redis.url", () -> "redis://" + TestInfrastructure.redis().getHost()
                + ":" + TestInfrastructure.redis().getMappedPort(6379));
        registry.add("jwt.private-key-path", () -> TestInfrastructure.keyDirectory().resolve("private.key").toString());
        registry.add("jwt.public-key-path", () -> TestInfrastructure.keyDirectory().resolve("public.key").toString());
    }

    @BeforeEach
    @AfterEach
    void cleanDatabase() throws SQLException {
        try (Connection connection = TestInfrastructure.superuserConnection();
                Statement statement = connection.createStatement()) {
            for (String table : TABLES_IN_DELETE_ORDER) {
                statement.executeUpdate("DELETE FROM " + table);
            }
        }
    }
}
