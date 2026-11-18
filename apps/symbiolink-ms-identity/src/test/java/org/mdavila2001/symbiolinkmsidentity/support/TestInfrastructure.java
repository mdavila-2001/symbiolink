package org.mdavila2001.symbiolinkmsidentity.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.Base64;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.rabbitmq.RabbitMQContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Process-wide singleton containers, started on first use so that a machine without Docker skips the
 * integration tests instead of failing while loading the class. Postgres gets the official DDL and the
 * application connects as the real DML-only role, never as the superuser.
 */
public final class TestInfrastructure {

    public static final String APP_ROLE = "identity_app_user";
    public static final String APP_ROLE_PASSWORD = "identity-test-password";
    public static final String BROKER_USER = "symbiolink_svc";
    public static final String BROKER_PASSWORD = "symbiolink-dev";
    public static final String BROKER_VHOST = "/symbiolink";

    private static final String DATABASE = "symbiolink_identity_db";
    private static final String SUPERUSER = "test";
    private static final String DDL = "infra/database/migrations/01_symbiolink_identity_db.sql";
    private static final String DEFINITIONS = "infra/rabbitmq/definitions.json";
    private static final String BROKER_CONF = "infra/rabbitmq/rabbitmq.conf";
    private static final int REDIS_PORT = 6379;
    private static final int RSA_KEY_BITS = 2048;
    private static final boolean REUSE_CONTAINERS =
            Boolean.parseBoolean(System.getenv().getOrDefault("TESTCONTAINERS_REUSE_ENABLE", "false"));

    private static PostgreSQLContainer postgres;
    private static RabbitMQContainer rabbitmq;
    private static GenericContainer<?> redis;
    private static Path keyDirectory;

    private TestInfrastructure() {
    }

    public static synchronized PostgreSQLContainer postgres() {
        if (postgres == null) {
            PostgreSQLContainer container = new PostgreSQLContainer("postgres:16-alpine")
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
                    .withCopyFileToContainer(MountableFile.forHostPath(repoFile(BROKER_CONF)), "/etc/rabbitmq/rabbitmq.conf")
                    .withCopyFileToContainer(
                            MountableFile.forHostPath(repoFile(DEFINITIONS)), "/etc/rabbitmq/definitions.json")
                    .withReuse(REUSE_CONTAINERS);
            container.start();
            rabbitmq = container;
        }
        return rabbitmq;
    }

    public static synchronized GenericContainer<?> redis() {
        if (redis == null) {
            GenericContainer<?> container = new GenericContainer<>("redis:7.4-alpine")
                    .withExposedPorts(REDIS_PORT)
                    .waitingFor(Wait.forLogMessage(".*Ready to accept connections.*", 1))
                    .withStartupTimeout(Duration.ofSeconds(60))
                    .withReuse(REUSE_CONTAINERS);
            container.start();
            redis = container;
        }
        return redis;
    }

    /** Directory holding a throwaway RSA pair in the same PEM formats generate-jwt-keys.mjs produces. */
    public static synchronized Path keyDirectory() {
        if (keyDirectory == null) {
            keyDirectory = writeKeyPair();
        }
        return keyDirectory;
    }

    public static Connection superuserConnection() throws SQLException {
        PostgreSQLContainer container = postgres();
        return DriverManager.getConnection(container.getJdbcUrl(), SUPERUSER, SUPERUSER);
    }

    private static void applyOfficialDdl(PostgreSQLContainer container) {
        try (Connection connection = DriverManager.getConnection(container.getJdbcUrl(), SUPERUSER, SUPERUSER);
                Statement statement = connection.createStatement()) {
            statement.execute(Files.readString(repoFile(DDL), StandardCharsets.UTF_8));
            statement.execute("ALTER ROLE " + APP_ROLE + " WITH LOGIN PASSWORD '" + APP_ROLE_PASSWORD + "'");
        } catch (SQLException | IOException e) {
            throw new IllegalStateException("Could not apply " + DDL, e);
        }
    }

    private static Path writeKeyPair() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(RSA_KEY_BITS);
            KeyPair pair = generator.generateKeyPair();
            Path directory = Files.createTempDirectory("identity-keys");
            Files.writeString(directory.resolve("private.key"), pem("PRIVATE KEY", pair.getPrivate().getEncoded()));
            Files.writeString(directory.resolve("public.key"), pem("PUBLIC KEY", pair.getPublic().getEncoded()));
            directory.toFile().deleteOnExit();
            return directory;
        } catch (NoSuchAlgorithmException | IOException e) {
            throw new UncheckedIOException(new IOException("Could not create the test key pair", e));
        }
    }

    private static String pem(String label, byte[] der) {
        String body = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(der);
        return "-----BEGIN " + label + "-----\n" + body + "\n-----END " + label + "-----\n";
    }

    private static Path repoFile(String relative) {
        Path current = Path.of("").toAbsolutePath();
        while (current != null) {
            Path candidate = current.resolve(relative);
            if (Files.exists(candidate)) {
                return candidate;
            }
            current = current.getParent();
        }
        throw new IllegalStateException(relative + " not found above " + Path.of("").toAbsolutePath());
    }
}
