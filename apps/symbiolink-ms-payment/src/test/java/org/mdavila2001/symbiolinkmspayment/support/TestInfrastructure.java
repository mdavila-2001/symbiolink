package org.mdavila2001.symbiolinkmspayment.support;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.containers.RabbitMQContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Throwaway PostgreSQL (official DDL + DML-only payments_app_user role) and RabbitMQ (official definitions.json)
 * containers for isolated integration tests. Never connects to shared or remote databases.
 */
public final class TestInfrastructure {

    public static final String APP_ROLE = "payments_app_user";
    public static final String APP_ROLE_PASSWORD = "test-password";
    public static final String BROKER_USER = "symbiolink_svc";
    public static final String BROKER_PASSWORD = "symbiolink-dev";
    public static final String BROKER_VHOST = "/symbiolink";

    private static final String DATABASE = "symbiolink_payments_db";
    private static final String SUPERUSER = "test";
    private static final String DDL = "infra/database/migrations/07_symbiolink_payments_db.sql";
    private static final String DEFINITIONS = "infra/rabbitmq/definitions.json";
    private static final String BROKER_CONF = "infra/rabbitmq/rabbitmq.conf";
    private static final boolean REUSE_CONTAINERS =
            Boolean.parseBoolean(System.getenv().getOrDefault("TESTCONTAINERS_REUSE_ENABLE", "false"));

    private static PostgreSQLContainer<?> postgres;
    private static RabbitMQContainer rabbitmq;

    private TestInfrastructure() {}

    public static synchronized PostgreSQLContainer<?> postgres() {
        if (postgres == null) {
            PostgreSQLContainer<?> container = new PostgreSQLContainer<>("postgres:16-alpine")
                    .withDatabaseName(DATABASE)
                    .withUsername(SUPERUSER)
                    .withPassword(SUPERUSER)
                    .withReuse(REUSE_CONTAINERS);
            container.start();
            applyOfficialDdl(container);
            postgres = container;
        }
        return postgres;
    }

    public static synchronized RabbitMQContainer rabbitmq() {
        if (rabbitmq == null) {
            RabbitMQContainer container = new RabbitMQContainer("rabbitmq:3.13-management-alpine")
                    .withCopyFileToContainer(
                            MountableFile.forHostPath(repoFile(BROKER_CONF)), "/etc/rabbitmq/rabbitmq.conf")
                    .withCopyFileToContainer(
                            MountableFile.forHostPath(repoFile(DEFINITIONS)), "/etc/rabbitmq/definitions.json")
                    .withReuse(REUSE_CONTAINERS);
            container.start();
            rabbitmq = container;
        }
        return rabbitmq;
    }

    private static void applyOfficialDdl(PostgreSQLContainer<?> container) {
        try (Connection connection = DriverManager.getConnection(container.getJdbcUrl(), SUPERUSER, SUPERUSER);
                Statement statement = connection.createStatement()) {
            statement.execute(Files.readString(repoFile(DDL), StandardCharsets.UTF_8));
            statement.execute("ALTER ROLE " + APP_ROLE + " WITH LOGIN PASSWORD '" + APP_ROLE_PASSWORD + "'");
        } catch (SQLException | IOException ex) {
            throw new IllegalStateException("Could not apply " + DDL, ex);
        }
    }

    private static Path repoFile(String relativePath) {
        Path current = Path.of("").toAbsolutePath();
        while (current != null) {
            Path candidate = current.resolve(relativePath);
            if (Files.exists(candidate)) {
                return candidate;
            }
            current = current.getParent();
        }
        throw new IllegalStateException("Cannot locate repository file: " + relativePath);
    }

    public static final class Initializer
            implements ApplicationContextInitializer<ConfigurableApplicationContext> {

        @Override
        public void initialize(ConfigurableApplicationContext context) {
            PostgreSQLContainer<?> pg = postgres();
            RabbitMQContainer mq = rabbitmq();
            TestPropertyValues.of(
                            "spring.datasource.url=" + pg.getJdbcUrl(),
                            "spring.datasource.username=" + APP_ROLE,
                            "spring.datasource.password=" + APP_ROLE_PASSWORD,
                            "spring.rabbitmq.host=" + mq.getHost(),
                            "spring.rabbitmq.port=" + mq.getAmqpPort(),
                            "spring.rabbitmq.username=" + BROKER_USER,
                            "spring.rabbitmq.password=" + BROKER_PASSWORD,
                            "spring.rabbitmq.virtual-host=" + BROKER_VHOST)
                    .applyTo(context.getEnvironment());
        }
    }
}
