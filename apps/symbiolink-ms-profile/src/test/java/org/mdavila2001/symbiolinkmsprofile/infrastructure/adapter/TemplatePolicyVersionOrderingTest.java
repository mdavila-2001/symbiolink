package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;

/** Real PostgreSQL: events may arrive in any order, the highest template version always wins. */
class TemplatePolicyVersionOrderingTest extends IntegrationTestBase {

    private static final String THEME = "ordering-aurora";

    @Autowired
    private TemplatePolicyRepository policies;

    @Test
    void aDeactivationNewerThanTheStoredPolicyWinsAndALateOlderPolicyCannotResurrectIt() {
        policies.upsertIfNewerVersion(new TemplatePolicy(THEME, false, true, 2L));

        assertThat(policies.markDeactivatedIfNewer(THEME, 3L)).isTrue();
        assertThat(policies.upsertIfNewerVersion(new TemplatePolicy(THEME, false, true, 2L))).isFalse();

        TemplatePolicy stored = policies.findByThemeId(THEME).orElseThrow();
        assertThat(stored.active()).isFalse();
        assertThat(stored.version()).isEqualTo(3L);
    }

    @Test
    void aStaleDeactivationIsIgnoredWhenTheTemplateWasRepublishedLater() {
        policies.upsertIfNewerVersion(new TemplatePolicy(THEME + "-b", false, true, 4L));

        assertThat(policies.markDeactivatedIfNewer(THEME + "-b", 3L)).isFalse();

        assertThat(policies.findByThemeId(THEME + "-b").orElseThrow().active()).isTrue();
    }

    @Test
    void aDeactivationArrivingBeforeAnyPolicyCreatesTheInactiveRowAtThatVersion() {
        assertThat(policies.markDeactivatedIfNewer(THEME + "-c", 5L)).isTrue();
        assertThat(policies.upsertIfNewerVersion(new TemplatePolicy(THEME + "-c", false, true, 4L))).isFalse();

        TemplatePolicy stored = policies.findByThemeId(THEME + "-c").orElseThrow();
        assertThat(stored.active()).isFalse();
        assertThat(stored.version()).isEqualTo(5L);
    }

    @Test
    void aHigherVersionPolicyReactivatesAfterTheDeactivation() {
        policies.markDeactivatedIfNewer(THEME + "-d", 3L);

        assertThat(policies.upsertIfNewerVersion(new TemplatePolicy(THEME + "-d", false, true, 4L))).isTrue();

        assertThat(policies.findByThemeId(THEME + "-d").orElseThrow().active()).isTrue();
    }
}
