package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;

class LinkSourceTest {

    @Test
    void createsValidPortfolioSourceWithBriefcaseIconAndMatchesQuery() {
        Instant now = Instant.parse("2026-11-20T18:00:00Z");
        LinkSource source = LinkSource.create(
                LinkSourceCode.of(" Portfolio "),
                "Portafolio",
                LinkSourceCategory.fromRaw("portfolio"),
                "briefcase",
                Optional.empty(),
                "https://",
                "https://tu-portafolio.dev",
                Optional.of("#0f766e"),
                30,
                now);

        assertThat(source.code().value()).isEqualTo("portfolio");
        assertThat(source.category()).isEqualTo(LinkSourceCategory.PORTFOLIO);
        assertThat(source.iconKey()).isEqualTo("briefcase");
        assertThat(source.brandColor()).contains("#0F766E");
        assertThat(source.active()).isTrue();
        assertThat(source.matchesQuery("porta")).isTrue();
        assertThat(source.matchesQuery("music")).isFalse();
    }

    @Test
    void rejectsUnsafeBaseUrlAndInvalidBrandColor() {
        Instant now = Instant.parse("2026-11-20T18:00:00Z");

        assertThatThrownBy(() -> LinkSource.create(
                LinkSourceCode.of("custom"),
                "Custom",
                LinkSourceCategory.OTHER,
                "globe",
                Optional.empty(),
                "javascript:alert(1)",
                "https://custom.dev",
                Optional.empty(),
                10,
                now)).isInstanceOf(InvalidLinkSourceException.class);

        assertThatThrownBy(() -> LinkSource.create(
                LinkSourceCode.of("custom"),
                "Custom",
                LinkSourceCategory.OTHER,
                "globe",
                Optional.empty(),
                "https://",
                "https://custom.dev",
                Optional.of("red"),
                10,
                now)).isInstanceOf(InvalidLinkSourceException.class);
    }
}
