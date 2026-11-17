package org.mdavila2001.symbiolinkmsprofile.support;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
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
    public static final String ENTITLEMENTS_CHANGED_QUEUE = "profile.entitlements-changed.queue";
    public static final String ENTITLEMENTS_CHANGED_ROUTING_KEY = "plan.entitlements.changed";
    public static final String USER_MODERATION_QUEUE = "profile.user-moderation.queue";
    public static final String USER_SUSPENDED_ROUTING_KEY = "identity.user.suspended";
    public static final String USER_REACTIVATED_ROUTING_KEY = "identity.user.reactivated";
    public static final String TEMPLATE_POLICY_QUEUE = "profile.template-policy.queue";
    public static final String TEMPLATE_DEACTIVATED_ROUTING_KEY = "template.deactivated";
    public static final String TEMPLATE_POLICY_CHANGED_ROUTING_KEY = "template.policy.changed";

    private static final String POSTGRES_IMAGE = "postgres:16-alpine";
    private static final String RABBIT_IMAGE = "rabbitmq:4-management-alpine";
    private static final String DB_NAME = "symbiolink_profile_db";
    private static final String INIT_SQL_CONTAINER_PATH =
            "/docker-entrypoint-initdb.d/02_symbiolink_profile_db.sql";
    private static final String ROOT_DDL_PATH =
            "infra/database/migrations/02_symbiolink_profile_db.sql";
    private static final String MODULE_DDL_PATH =
            "../../infra/database/migrations/02_symbiolink_profile_db.sql";
    private static final String DATASOURCE_URL_KEY = "SPRING_DATASOURCE_URL";
    private static final String DATASOURCE_USER_KEY = "SPRING_DATASOURCE_USERNAME";
    private static final String DATASOURCE_PASS_KEY = "SPRING_DATASOURCE_PASSWORD";

    private static final Map<String, String> DOTENV = loadDotEnv();
    protected static final PostgreSQLContainer POSTGRES = initPostgresIfNeeded();
    protected static final RabbitMQContainer RABBITMQ = new RabbitMQContainer(RABBIT_IMAGE);

    static {
        RABBITMQ.start();
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanDatabaseTables() {
        jdbcTemplate.execute("DELETE FROM profile_core.content_blocks");
        jdbcTemplate.execute("DELETE FROM profile_core.profiles");
        jdbcTemplate.execute("DELETE FROM profile_core.entitlements_projections");
        jdbcTemplate.execute("DELETE FROM profile_infra.inbox_events");
        jdbcTemplate.execute("DELETE FROM profile_core.template_policies");
        jdbcTemplate.update("""
                INSERT INTO profile_core.template_policies (theme_id, is_premium, active, version)
                VALUES
                    ('minimal', FALSE, TRUE, 1),
                    ('dark', FALSE, TRUE, 1),
                    ('creator', TRUE, TRUE, 1),
                    ('professional', TRUE, TRUE, 1)
                ON CONFLICT (theme_id) DO NOTHING
                """);
    }

    private static PostgreSQLContainer initPostgresIfNeeded() {
        if (hasExternalDatasource()) {
            return null;
        }
        PostgreSQLContainer container = createPostgresContainer();
        container.start();
        return container;
    }

    private static boolean hasExternalDatasource() {
        String url = resolveEnvValue(DATASOURCE_URL_KEY);
        return !url.isBlank() && !url.contains("<host>") && !url.contains("neon.tech");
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

    private static Map<String, String> loadDotEnv() {
        List<Path> candidates = List.of(
                Path.of("apps/symbiolink-ms-profile/.env"),
                Path.of(".env"));
        for (Path candidate : candidates) {
            if (Files.exists(candidate)) {
                return parseEnvFile(candidate);
            }
        }
        return Map.of();
    }

    private static Map<String, String> parseEnvFile(Path path) {
        Map<String, String> values = new HashMap<>();
        try {
            for (String line : Files.readAllLines(path)) {
                putEnvLine(values, line.trim());
            }
        } catch (IOException ignored) {
            return Map.of();
        }
        return Map.copyOf(values);
    }

    private static void putEnvLine(Map<String, String> values, String trimmed) {
        int sep = trimmed.indexOf('=');
        if (!trimmed.isEmpty() && !trimmed.startsWith("#") && sep > 0) {
            values.put(trimmed.substring(0, sep).trim(), trimmed.substring(sep + 1).trim());
        }
    }

    private static String resolveEnvValue(String key) {
        String fromEnv = System.getenv(key);
        if (fromEnv != null && !fromEnv.isBlank()) {
            return fromEnv;
        }
        return DOTENV.getOrDefault(key, "");
    }

    @DynamicPropertySource
    static void registerContainerProperties(DynamicPropertyRegistry registry) {
        registerDatasourceProperties(registry);
        registry.add("spring.rabbitmq.host", RABBITMQ::getHost);
        registry.add("spring.rabbitmq.port", RABBITMQ::getAmqpPort);
        registry.add("spring.rabbitmq.username", RABBITMQ::getAdminUsername);
        registry.add("spring.rabbitmq.password", RABBITMQ::getAdminPassword);
    }

    private static void registerDatasourceProperties(DynamicPropertyRegistry registry) {
        if (hasExternalDatasource()) {
            registry.add("spring.datasource.url", () -> resolveEnvValue(DATASOURCE_URL_KEY));
            registry.add("spring.datasource.username", () -> resolveEnvValue(DATASOURCE_USER_KEY));
            registry.add("spring.datasource.password", () -> resolveEnvValue(DATASOURCE_PASS_KEY));
            return;
        }
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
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
        Queue entitlementsChangedQueue() {
            return QueueBuilder.durable(ENTITLEMENTS_CHANGED_QUEUE)
                    .deadLetterExchange(DLX_EXCHANGE)
                    .build();
        }

        @Bean
        Binding userRegisteredBinding(Queue userRegisteredQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(userRegisteredQueue)
                    .to(symbiolinkTopicExchange)
                    .with(USER_REGISTERED_ROUTING_KEY);
        }

        @Bean
        Binding entitlementsChangedBinding(
                Queue entitlementsChangedQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(entitlementsChangedQueue)
                    .to(symbiolinkTopicExchange)
                    .with(ENTITLEMENTS_CHANGED_ROUTING_KEY);
        }

        @Bean
        Binding deadLetterBinding(Queue deadLetterQueue, FanoutExchange symbiolinkDlxExchange) {
            return BindingBuilder.bind(deadLetterQueue).to(symbiolinkDlxExchange);
        }

        @Bean
        Queue userModerationQueue() {
            return QueueBuilder.durable(USER_MODERATION_QUEUE)
                    .deadLetterExchange(DLX_EXCHANGE)
                    .build();
        }

        @Bean
        Binding userSuspendedBinding(Queue userModerationQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(userModerationQueue)
                    .to(symbiolinkTopicExchange)
                    .with(USER_SUSPENDED_ROUTING_KEY);
        }

        @Bean
        Binding userReactivatedBinding(Queue userModerationQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(userModerationQueue)
                    .to(symbiolinkTopicExchange)
                    .with(USER_REACTIVATED_ROUTING_KEY);
        }

        @Bean
        Queue templatePolicyQueue() {
            return QueueBuilder.durable(TEMPLATE_POLICY_QUEUE)
                    .deadLetterExchange(DLX_EXCHANGE)
                    .build();
        }

        @Bean
        Binding templateDeactivatedBinding(Queue templatePolicyQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(templatePolicyQueue)
                    .to(symbiolinkTopicExchange)
                    .with(TEMPLATE_DEACTIVATED_ROUTING_KEY);
        }

        @Bean
        Binding templatePolicyChangedBinding(Queue templatePolicyQueue, TopicExchange symbiolinkTopicExchange) {
            return BindingBuilder.bind(templatePolicyQueue)
                    .to(symbiolinkTopicExchange)
                    .with(TEMPLATE_POLICY_CHANGED_ROUTING_KEY);
        }
    }
}
