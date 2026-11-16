package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ScheduleLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class ScheduleLinkUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private EntitlementsRepository entitlementsRepository;
    private ScheduleLinkUseCase useCase;

    private UUID accountRaw;
    private AccountId accountId;
    private UUID profileRaw;
    private ProfileId profileId;
    private UUID linkRaw;
    private LinkId linkId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        useCase = new ScheduleLinkUseCase(profileRepository, linkRepository, entitlementsRepository);

        accountRaw = UUID.randomUUID();
        accountId = new AccountId(accountRaw);
        profileRaw = UUID.randomUUID();
        profileId = new ProfileId(profileRaw);
        linkRaw = UUID.randomUUID();
        linkId = new LinkId(linkRaw);
    }

    private Profile ownedProfile() {
        return Profile.restore(profileId, accountId, new DisplayName("Alice"));
    }

    private ProfileLink ownedLink() {
        return new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("Promo"),
                Optional.empty(),
                LinkUrl.of("https://example.com"),
                Optional.empty(),
                0,
                true);
    }

    @Test
    void schedulesLinkWhenPlanHasScheduledLinksCapability() {
        Instant start = Instant.parse("2026-12-01T10:00:00Z");
        Instant end = Instant.parse("2026-12-10T10:00:00Z");
        Entitlements pro = new Entitlements(accountId, "PRO", 3, -1, true, true, true, true);
        ProfileLink link = ownedLink();

        when(profileRepository.findByIdAndAccountId(profileId, accountId)).thenReturn(Optional.of(ownedProfile()));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(pro));

        LinkView result = useCase.execute(new ScheduleLinkCommand(
                accountRaw, profileRaw, linkRaw, Optional.of(start), Optional.of(end)));

        assertThat(result.scheduleStart()).isEqualTo(start);
        assertThat(result.scheduleEnd()).isEqualTo(end);
        verify(linkRepository).save(link);
    }

    @Test
    void rejectsScheduleWithCapabilityDeniedWhenPlanIsBasico() {
        Instant start = Instant.parse("2026-12-01T10:00:00Z");
        when(profileRepository.findByIdAndAccountId(profileId, accountId)).thenReturn(Optional.of(ownedProfile()));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(ownedLink()));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));

        ScheduleLinkCommand command = new ScheduleLinkCommand(
                accountRaw, profileRaw, linkRaw, Optional.of(start), Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.LINK_SCHEDULE_REJECTED);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void rejectsInvertedScheduleWindow() {
        Instant start = Instant.parse("2026-12-10T10:00:00Z");
        Instant end = Instant.parse("2026-12-01T10:00:00Z");
        Entitlements pro = new Entitlements(accountId, "PRO", 3, -1, true, true, true, true);

        when(profileRepository.findByIdAndAccountId(profileId, accountId)).thenReturn(Optional.of(ownedProfile()));
        when(linkRepository.findById(linkId)).thenReturn(Optional.of(ownedLink()));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(pro));

        ScheduleLinkCommand command = new ScheduleLinkCommand(
                accountRaw, profileRaw, linkRaw, Optional.of(start), Optional.of(end));

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(InvalidLinkException.class);
    }

    @Test
    void deniesAccessWhenProfileBelongsToAnotherAccount() {
        when(profileRepository.findByIdAndAccountId(profileId, accountId)).thenReturn(Optional.empty());

        ScheduleLinkCommand command = new ScheduleLinkCommand(
                accountRaw, profileRaw, linkRaw, Optional.empty(), Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);
    }
}
