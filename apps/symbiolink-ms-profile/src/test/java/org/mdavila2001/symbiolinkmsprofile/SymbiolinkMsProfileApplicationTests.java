package org.mdavila2001.symbiolinkmsprofile;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class SymbiolinkMsProfileApplicationTests extends IntegrationTestBase {

    private static final String TABLE_EXISTS_SQL =
            "SELECT to_regclass(?) IS NOT NULL";

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void contextLoadsAndSchemaTablesExist() {
        assertThat(tableExists("profile_core.profiles")).isTrue();
        assertThat(tableExists("profile_core.entitlements_projections")).isTrue();
        assertThat(tableExists("profile_infra.inbox_events")).isTrue();
    }

    private Boolean tableExists(String qualifiedTable) {
        return jdbcTemplate.queryForObject(TABLE_EXISTS_SQL, Boolean.class, qualifiedTable);
    }
}
