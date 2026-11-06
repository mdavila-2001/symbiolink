package org.mdavila2001.symbiolinkmsprofile.support;

import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.rabbitmq.RabbitMQContainer;
import org.testcontainers.utility.MountableFile;

@SpringBootTest
@ActiveProfiles("test")
@Import(IntegrationTestBase.TestAmqpTopologyConfig.class)
public abstract class IntegrationTestBase {

    public static final String TOPIC_EXCHANGE = "symbiolink.events.topic";
    public static final String DLX_EXCHANGE = "symbiolink.events.dlx";
    public static final String USER_REGISTERED_QUEUE = "profile.user-registered.queue";
    public static final String DEAD_LETTER_QUEUE = "symbiolink.dead-letter.queue";
    public static final String USER_REGISTERED_ROUTING_KEY = "identity.user.registered";

    private static final String POSTGRES_IMAGE = "postgres:16-alpine";
    private static final String RABBIT_IMAGE = "rabbitmq:4-management-alpine";
    private static final String DB_NAME = "symbiolink_profile_db";
    private static final String INIT_SQL_CONTAINER_PATH =
            "/docker-entrypoint-initdb.d/02_symbiolink_profile_db.sql";
    private static final String ROOT_DDL_PATH =
            "infra/database/migrations/02_symbiolink_profile_db.sql";
    private static final String MODULE_DDL_PATH =
            "../../infra/database/migrations/02_symbiolink_profile_db.sql";

    protected static final PostgreSQLContainer POSTGRES = createPostgresContainer();
    protected static final RabbitMQContainer RABBITMQ = new RabbitMQContainer(RABBIT_IMAGE);

    static {
        POSTGRES.start();
        RABBITMQ.start();
    }

    private static PostgreSQLContainer createPostgresContainer() {
        MountableFile ddlFile = MountableFile.forHostPath(resolveMigrationPath());
        return new PostgreSQLContainer(POSTGRES_IMAGE)
                .withDatabaseName(DB_NAME)
                .withCopyFileToContainer(ddlFile, INIT_SQL_CONTAINER_PATH);
    }

    private static Path resolveMigrationPath() {
        Path fromRoot = Path.of(ROOT_DDL_PATH);
        if (Files.exists(fromRoot)) {
            return fromRoot.toAbsolutePath().normalize();
        }
        return Path.of(MODULE_DDL_PATH).toAbsolutePath().normalize();
    }

    @DynamicPropertySource
    static void registerContainerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.rabbitmq.host", RABBITMQ::getHost);
        registry.add("spring.rabbitmq.port", RABBITMQ::getAmqpPort);
        registry.add("spring.rabbitmq.username", RABBITMQ::getAdminUsername);
        registry.add("spring.rabbitmq.password", RABBITMQ::getAdminPassword);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class TestAmqpTopologyConfig {

        @Bean
        TopicExchange symbiolinkTopicExchange() {
            return new TopicExchange(TOPIC_EXCHANGE, true, false);
        }

        @Bean
        FanoutExchange symbiolinkDlxExchange() {
            return new FanoutExchange(DLX_EXCHANGE, true, false);
        }

        @Bean
        Queue userRegisteredQueue() {
            return QueueBuilder.durable(USER_REGISTERED_QUEUE)
                    .deadLetterExchange(DLX_EXCHANGE)
                    .build();
        }

        @Bean
        Queue deadLetterQueue() {
            return QueueBuilder.durable(DEAD_LETTER_QUEUE).build();
        }

        @Bean
        Binding userRegisteredBinding(Queue userRegisteredQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(userRegisteredQueue)
                    .to(symbiolinkTopicExchange)
                    .with(USER_REGISTERED_ROUTING_KEY);
        }

        @Bean
        Binding deadLetterBinding(Queue deadLetterQueue, FanoutExchange symbiolinkDlxExchange) {
            return BindingBuilder.bind(deadLetterQueue).to(symbiolinkDlxExchange);
        }
    }
}
