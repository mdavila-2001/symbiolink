package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;

public interface TemplatePolicyRepository {

    Optional<TemplatePolicy> findByThemeId(String themeId);

    boolean upsertIfNewerVersion(TemplatePolicy policy);

    void markDeactivated(String themeId);
}
