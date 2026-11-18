package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;

public interface TemplatePolicyRepository {

    Optional<TemplatePolicy> findByThemeId(String themeId);

    boolean upsertIfNewerVersion(TemplatePolicy policy);

    /** Legacy events without a version: bumps the local version by one. */
    void markDeactivated(String themeId);

    /**
     * Marks the policy inactive only when {@code version} is not older than the stored one, so a late
     * {@code template.policy.changed} can never resurrect a template that was deactivated afterwards.
     *
     * @return {@code true} when the deactivation was applied, {@code false} when it was stale
     */
    boolean markDeactivatedIfNewer(String themeId, long version);
}
