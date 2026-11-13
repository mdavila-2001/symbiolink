package org.mdavila2001.symbiolinkmspayment.support;

import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;
import org.junit.jupiter.api.extension.ConditionEvaluationResult;
import org.junit.jupiter.api.extension.ExecutionCondition;
import org.junit.jupiter.api.extension.ExtensionContext;

public class LocalPostgresCondition implements ExecutionCondition {

    private static final String TEST_PROPERTIES = "/application-test.properties";
    private static final int CHECK_TIMEOUT_SECONDS = 2;

    @Override
    public ConditionEvaluationResult evaluateExecutionCondition(ExtensionContext context) {
        Properties props = load();
        String url = props.getProperty("spring.datasource.url");
        try (Connection connection = DriverManager.getConnection(
                url, props.getProperty("spring.datasource.username"), props.getProperty("spring.datasource.password"))) {
            return connection.isValid(CHECK_TIMEOUT_SECONDS)
                    ? ConditionEvaluationResult.enabled("PostgreSQL available at " + url)
                    : ConditionEvaluationResult.disabled("PostgreSQL at " + url + " did not answer");
        } catch (SQLException unavailable) {
            return ConditionEvaluationResult.disabled("PostgreSQL not available at " + url + ": " + unavailable.getMessage());
        }
    }

    private Properties load() {
        try (InputStream in = LocalPostgresCondition.class.getResourceAsStream(TEST_PROPERTIES)) {
            Properties props = new Properties();
            props.load(in);
            return props;
        } catch (IOException | NullPointerException unreadable) {
            throw new IllegalStateException("Cannot read " + TEST_PROPERTIES, unreadable);
        }
    }
}
