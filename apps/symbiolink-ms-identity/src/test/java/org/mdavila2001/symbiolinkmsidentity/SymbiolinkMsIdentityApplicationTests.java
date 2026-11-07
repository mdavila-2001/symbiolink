package org.mdavila2001.symbiolinkmsidentity;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.mdavila2001.symbiolinkmsidentity.support.TestInfrastructure;

/** The application boots with ddl-auto=validate against the official DDL, connecting as the DML-only role. */
class SymbiolinkMsIdentityApplicationTests extends IntegrationTestBase {

    @Test
    void contextLoadsAndTheOfficialTablesExist() throws SQLException {
        try (Connection connection = TestInfrastructure.superuserConnection();
                Statement statement = connection.createStatement();
                ResultSet result = statement.executeQuery("SELECT to_regclass('identity_core.accounts')")) {
            assertThat(result.next()).isTrue();
            assertThat(result.getString(1)).isEqualTo("identity_core.accounts");
        }
    }
}
