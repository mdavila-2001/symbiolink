package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkLimitReachedException;

class ProfileLinkTest {

    @Test
    @DisplayName("Crea enlace con valores validos y estado activo")
    void createsValidActiveLink() {
        ProfileId profileId = ProfileId.newId();
        LinkTitle title = LinkTitle.of("GitHub");
        LinkUrl url = LinkUrl.of("https://github.com/mdavila-2001");

        ProfileLink link = ProfileLink.create(profileId, title, Optional.empty(), url, 0);

        assertThat(link.id()).isNotNull();
        assertThat(link.profileId()).isEqualTo(profileId);
        assertThat(link.title().value()).isEqualTo("GitHub");
        assertThat(link.url().value()).isEqualTo("https://github.com/mdavila-2001");
        assertThat(link.isActive()).isTrue();
        assertThat(link.sortOrder()).isZero();
    }

    @Test
    @DisplayName("Rechaza un iconKey o codigo de fuente que no cumple el patron del catalogo")
    void rejectsMalformedIconKeyAndSourceCode() {
        for (String bad : new String[] {"bad key!", "\"><img onerror=x>", "x".repeat(65)}) {
            assertThatThrownBy(() -> ProfileLink.create(
                    ProfileId.newId(),
                    LinkTitle.of("Portfolio"),
                    Optional.empty(),
                    LinkUrl.of("https://symbiolink.io"),
                    Optional.empty(),
                    Optional.empty(),
                    Optional.of(bad),
                    0))
                    .isInstanceOf(InvalidLinkException.class);
        }
        ProfileLink valid = ProfileLink.create(
                ProfileId.newId(),
                LinkTitle.of("Portfolio"),
                Optional.empty(),
                LinkUrl.of("https://symbiolink.io"),
                Optional.empty(),
                Optional.of("Github"),
                Optional.of("github"),
                0);
        assertThat(valid.iconKey()).contains("github");
        assertThat(valid.sourceCode()).contains("github");
    }

    @Test
    @DisplayName("Permite activar, desactivar y reordenar")
    void togglesAndReorders() {
        ProfileLink link = ProfileLink.create(
                ProfileId.newId(),
                LinkTitle.of("Twitter"),
                Optional.of("Sigueme"),
                LinkUrl.of("https://x.com"),
                1);

        link.deactivate();
        assertThat(link.isActive()).isFalse();

        link.activate();
        assertThat(link.isActive()).isTrue();

        link.reorder(5);
        assertThat(link.sortOrder()).isEqualTo(5);
    }

    @Test
    @DisplayName("Entitlements bloquea activacion si supera cuota en BASICO")
    void entitlementsEnforcesQuota() {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Entitlements entitlements = Entitlements.basicFor(accountId);

        assertThat(entitlements.maxActiveLinks()).isEqualTo(5);
        entitlements.ensureCanActivateLink(4);

        assertThatThrownBy(() -> entitlements.ensureCanActivateLink(5))
                .isInstanceOf(LinkLimitReachedException.class);
    }

    @Test
    @DisplayName("LinkUrl rechaza URLs sin host aunque tengan esquema http o https")
    void linkUrlRejectsOpaqueUrlsWithoutHost() {
        assertThatThrownBy(() -> LinkUrl.of("http:foo"))
                .isInstanceOf(InvalidLinkException.class);
        assertThatThrownBy(() -> LinkUrl.of("https:///path-only"))
                .isInstanceOf(InvalidLinkException.class);
        assertThat(LinkUrl.of("https://example.com/ok?x=1").value())
                .isEqualTo("https://example.com/ok?x=1");
    }

    @Test
    @DisplayName("Normaliza subtitulo opcional, rechaza > 160 chars y LinkView no inventa placeholder")
    void normalizesSubtitleAndLinkViewOmitsPlaceholder() {
        ProfileId profileId = ProfileId.newId();
        ProfileLink blankSub = ProfileLink.create(
                profileId,
                LinkTitle.of("Site"),
                Optional.of("   "),
                LinkUrl.of("https://example.com"),
                0);
        assertThat(blankSub.subtitle()).isEmpty();
        assertThat(LinkView.fromDomain(blankSub).subtitle()).isNull();

        ProfileLink trimmedSub = ProfileLink.create(
                profileId,
                LinkTitle.of("Docs"),
                Optional.of("  Recurso oficial  "),
                LinkUrl.of("https://example.com/docs"),
                1);
        assertThat(trimmedSub.subtitle()).contains("Recurso oficial");
        assertThat(LinkView.fromDomain(trimmedSub).subtitle()).isEqualTo("Recurso oficial");

        String tooLong = "x".repeat(161);
        assertThatThrownBy(() -> ProfileLink.create(
                profileId,
                LinkTitle.of("Too Long"),
                Optional.of(tooLong),
                LinkUrl.of("https://example.com/long"),
                2)).isInstanceOf(InvalidLinkException.class);
    }

    @Test
    @DisplayName("hasSchedule detecta ventana activa y clearSchedule limpia inicio y fin")
    void detectsAndClearsSchedule() {
        ProfileLink link = ProfileLink.create(
                ProfileId.newId(),
                LinkTitle.of("Promo"),
                Optional.empty(),
                LinkUrl.of("https://example.com/promo"),
                0);
        assertThat(link.hasSchedule()).isFalse();

        java.time.Instant start = java.time.Instant.parse("2026-11-16T00:00:00Z");
        java.time.Instant end = java.time.Instant.parse("2026-11-20T00:00:00Z");
        link.schedule(Optional.of(start), Optional.of(end));
        assertThat(link.hasSchedule()).isTrue();

        link.clearSchedule();
        assertThat(link.hasSchedule()).isFalse();
        assertThat(link.scheduleStart()).isEmpty();
        assertThat(link.scheduleEnd()).isEmpty();
    }
}
