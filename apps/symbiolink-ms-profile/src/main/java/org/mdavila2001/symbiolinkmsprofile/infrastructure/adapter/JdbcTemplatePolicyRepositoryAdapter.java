package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class JdbcTemplatePolicyRepositoryAdapter implements TemplatePolicyRepository {

    private static final String FIND_BY_THEME_ID_SQL = """
            SELECT theme_id, is_premium, active, version
            FROM profile_core.template_policies
            WHERE theme_id = ?
            """;

    private static final String UPSERT_IF_NEWER_VERSION_SQL = """
            INSERT INTO profile_core.template_policies (theme_id, is_premium, active, version, updated_at)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT (theme_id) DO UPDATE
            SET is_premium = EXCLUDED.is_premium,
                active = EXCLUDED.active,
                version = EXCLUDED.version,
                updated_at = CURRENT_TIMESTAMP
            WHERE EXCLUDED.version >= profile_core.template_policies.version
            """;

    private static final String MARK_DEACTIVATED_SQL = """
            INSERT INTO profile_core.template_policies (theme_id, is_premium, active, version, updated_at)
            VALUES (?, FALSE, FALSE, 1, CURRENT_TIMESTAMP)
            ON CONFLICT (theme_id) DO UPDATE
            SET active = FALSE,
                version = profile_core.template_policies.version + 1,
                updated_at = CURRENT_TIMESTAMP
            """;

    private static final String MARK_DEACTIVATED_IF_NEWER_SQL = """
            INSERT INTO profile_core.template_policies (theme_id, is_premium, active, version, updated_at)
            VALUES (?, FALSE, FALSE, ?, CURRENT_TIMESTAMP)
            ON CONFLICT (theme_id) DO UPDATE
            SET active = FALSE,
                version = EXCLUDED.version,
                updated_at = CURRENT_TIMESTAMP
            WHERE EXCLUDED.version >= profile_core.template_policies.version
            """;

    private final JdbcTemplate jdbcTemplate;

    public JdbcTemplatePolicyRepositoryAdapter(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = Objects.requireNonNull(jdbcTemplate, "jdbcTemplate must not be null");
    }

    @Override
    public Optional<TemplatePolicy> findByThemeId(String themeId) {
        if (themeId == null || themeId.isBlank()) {
            return Optional.empty();
        }
        String normalized = normalizeThemeId(themeId);
        List<TemplatePolicy> rows = jdbcTemplate.query(
                FIND_BY_THEME_ID_SQL,
                this::mapRow,
                normalized);
        return rows.stream().findFirst();
    }

    @Override
    public boolean upsertIfNewerVersion(TemplatePolicy policy) {
        Objects.requireNonNull(policy, "policy must not be null");
        int updated = jdbcTemplate.update(
                UPSERT_IF_NEWER_VERSION_SQL,
                policy.themeId(),
                policy.isPremium(),
                policy.active(),
                policy.version());
        return updated > 0;
    }

    @Override
    public void markDeactivated(String themeId) {
        if (themeId == null || themeId.isBlank()) {
            return;
        }
        String normalized = normalizeThemeId(themeId);
        if (Profile.DEFAULT_THEME_ID.equals(normalized)) {
            return;
        }
        jdbcTemplate.update(MARK_DEACTIVATED_SQL, normalized);
    }

    @Override
    public boolean markDeactivatedIfNewer(String themeId, long version) {
        if (themeId == null || themeId.isBlank()) {
            return false;
        }
        String normalized = normalizeThemeId(themeId);
        if (Profile.DEFAULT_THEME_ID.equals(normalized)) {
            return false;
        }
        return jdbcTemplate.update(MARK_DEACTIVATED_IF_NEWER_SQL, normalized, version) > 0;
    }

    private TemplatePolicy mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new TemplatePolicy(
                rs.getString("theme_id"),
                rs.getBoolean("is_premium"),
                rs.getBoolean("active"),
                rs.getLong("version"));
    }

    private static String normalizeThemeId(String raw) {
        return raw.trim().toLowerCase(Locale.ROOT);
    }
}
