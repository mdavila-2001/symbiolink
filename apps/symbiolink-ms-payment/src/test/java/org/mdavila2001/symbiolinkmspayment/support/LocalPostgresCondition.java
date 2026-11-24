package org.mdavila2001.symbiolinkmspayment.support;

import java.sql.Connection;
import java.sql.DriverManager;
import org.junit.jupiter.api.extension.ConditionEvaluationResult;
import org.junit.jupiter.api.extension.ExecutionCondition;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.testcontainers.containers.PostgreSQLContainer;

public class LocalPostgresCondition implements ExecutionCondition {

    private static final int CHECK_TIMEOUT_SECONDS = 2;

    @Override
    public ConditionEvaluationResult evaluateExecutionCondition(ExtensionContext context) {
        try {
            PostgreSQLContainer<?> pg = TestInfrastructure.postgres();
            TestInfrastructure.rabbitmq();
            try (Connection connection = DriverManager.getConnection(
                    pg.getJdbcUrl(), TestInfrastructure.APP_ROLE, TestInfrastructure.APP_ROLE_PASSWORD)) {
                return connection.isValid(CHECK_TIMEOUT_SECONDS)
                        ? ConditionEvaluationResult.enabled("Throwaway PostgreSQL available at " + pg.getJdbcUrl())
                        : ConditionEvaluationResult.disabled("Throwaway PostgreSQL did not answer");
            }
        } catch (RuntimeException | java.sql.SQLException unavailable) {
            return ConditionEvaluationResult.disabled(
                    "Throwaway Testcontainers infrastructure not available: " + unavailable.getMessage());
        }
    }
}
