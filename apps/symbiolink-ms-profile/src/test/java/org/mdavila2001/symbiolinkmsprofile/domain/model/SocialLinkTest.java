package org.mdavila2001.symbiolinkmsprofile.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;

class SocialLinkTest {

    @Test
    void acceptsValidSourceCodesIncludingPortfolioAndSnapchatWithHttpsUrls() {
        List<SocialLink> links = List.of(
                SocialLink.of(" Instagram ", " https://instagram.com/alice "),
                SocialLink.of("youtube", "https://youtube.com/@alice"),
                SocialLink.of("portfolio", "https://alice.dev"),
                SocialLink.of("snapchat", "https://snapchat.com/add/alice"),
                SocialLink.of("X", "https://x.com/alice"),
                SocialLink.of("github", "https://github.com/alice"),
                SocialLink.of("linkedin", "https://www.linkedin.com/in/alice"),
                SocialLink.of("spotify", "https://open.spotify.com/artist/alice"));

        List<SocialLink> validated = SocialLink.validateCollection(links);

        assertThat(validated).hasSize(SocialLink.MAX_SOCIAL_LINKS);
        assertThat(validated.getFirst().platform()).isEqualTo(LinkSourceCode.of("instagram"));
        assertThat(validated.getFirst().sourceCode().value()).isEqualTo("instagram");
        assertThat(validated.getFirst().url()).isEqualTo("https://instagram.com/alice");
    }

    @Test
    void rejectsMoreThanMaxSocialLinks() {
        List<SocialLink> nineLinks = IntStream.range(0, 9)
                .mapToObj(i -> SocialLink.of("github", "https://github.com/user" + i))
                .toList();

        assertThatThrownBy(() -> SocialLink.validateCollection(nineLinks))
                .isInstanceOf(InvalidSocialLinkException.class)
                .hasMessageContaining("8");
    }

    @Test
    void rejectsInvalidSourceCodeFormatAndInsecureUrls() {
        assertThatThrownBy(() -> SocialLink.of("??invalid!!", "https://example.com/alice"))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> SocialLink.of("   ", "https://example.com/alice"))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> SocialLink.of("github", "http://github.com/alice"))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> SocialLink.of("github", "javascript:alert(1)"))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> SocialLink.of("github", "https:///alice"))
                .isInstanceOf(InvalidSocialLinkException.class);
        assertThatThrownBy(() -> SocialLink.of("github", "https://github.com/a b"))
                .isInstanceOf(InvalidSocialLinkException.class);
    }

    @Test
    void rejectsUrlsThatEmbedCredentialsToHideTheRealHost() {
        assertThatThrownBy(() -> SocialLink.of("github", "https://github.com@evil.example/x"))
                .isInstanceOf(InvalidSocialLinkException.class)
                .hasMessageContaining("credentials");
        assertThatThrownBy(() -> SocialLink.of("github", "https://user:secret@github.com/alice"))
                .isInstanceOf(InvalidSocialLinkException.class);
    }

    @Test
    void allowsEmptySocialLinksCollection() {
        assertThat(SocialLink.validateCollection(List.of())).isEmpty();
    }

    @Test
    void preservesExplicitUuidOrGeneratesNonNullUuidByDefault() {
        java.util.UUID explicit = java.util.UUID.randomUUID();
        SocialLink withExplicitId = SocialLink.of(explicit, "github", "https://github.com/alice");
        SocialLink generated = SocialLink.of("x", "https://x.com/alice");

        assertThat(withExplicitId.id()).isEqualTo(explicit);
        assertThat(generated.id()).isNotNull();
    }
}
