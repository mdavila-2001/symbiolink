package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.PublicProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class GetPublicProfileUseCaseTest {

    @Test
    void returnsOnlyLinksInsideActiveScheduleWindowAndReflectsBranding() {
        ProfileRepository profileRepository = mock(ProfileRepository.class);
        LinkRepository linkRepository = mock(LinkRepository.class);
        GetPublicProfileUseCase useCase = new GetPublicProfileUseCase(profileRepository, linkRepository);

        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile profile = Profile.restore(profileId, new AccountId(UUID.randomUUID()), new DisplayName("Alice"))
                .restoreLifecycle(Optional.of(Username.of("alice")), ProfileStatus.ACTIVE, 1L)
                .restoreCustomization(Optional.of("Bio"), Optional.empty(), "creator", true);

        Instant now = Instant.now();
        ProfileLink visibleNow = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("In Window"), Optional.empty(),
                LinkUrl.of("https://in.co"), Optional.empty(), 0, true,
                Optional.of(now.minus(1, ChronoUnit.HOURS)), Optional.of(now.plus(1, ChronoUnit.HOURS)));
        ProfileLink futureLink = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("Future"), Optional.empty(),
                LinkUrl.of("https://future.co"), Optional.empty(), 1, true,
                Optional.of(now.plus(1, ChronoUnit.DAYS)), Optional.empty());
        ProfileLink expiredLink = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("Expired"), Optional.empty(),
                LinkUrl.of("https://expired.co"), Optional.empty(), 2, true,
                Optional.empty(), Optional.of(now.minus(1, ChronoUnit.HOURS)));

        when(profileRepository.findByUsername(Username.of("alice"))).thenReturn(Optional.of(profile));
        when(linkRepository.findActiveByProfileId(profileId)).thenReturn(List.of(visibleNow, futureLink, expiredLink));

        PublicProfileView result = useCase.execute("alice");

        assertThat(result.hideBranding()).isTrue();
        assertThat(result.themeId()).isEqualTo("creator");
        assertThat(result.links()).extracting("title").containsExactly("In Window");
    }
}
