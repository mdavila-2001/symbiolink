package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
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

class SyncEntitlementsUseCaseTest {

    private EntitlementsRepository entitlementsRepository;
    private ProcessedEventRepository processedEventRepository;
    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private SyncEntitlementsUseCase useCase;

    private UUID accountIdRaw;
    private AccountId accountId;

    @BeforeEach
    void setUp() {
        entitlementsRepository = mock(EntitlementsRepository.class);
        processedEventRepository = mock(ProcessedEventRepository.class);
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);

        useCase = new SyncEntitlementsUseCase(
                entitlementsRepository,
                processedEventRepository,
                new ProfileLinkQuotaEnforcer(profileRepository, linkRepository));

        accountIdRaw = UUID.randomUUID();
        accountId = new AccountId(accountIdRaw);
    }

    @Test
    void skipsProcessingWhenEventIdAlreadyExistsInInbox() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(true);

        useCase.execute(eventId, accountIdRaw, 3, -1);

        verify(entitlementsRepository, never()).findForUpdate(any());
        verify(entitlementsRepository, never()).save(any());
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void locksEntitlementsUpdatesQuotasAndMarksEventProcessed() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));

        useCase.execute(eventId, accountIdRaw, 5, 20);

        verify(entitlementsRepository).findForUpdate(accountId);
        verify(entitlementsRepository).save(any(Entitlements.class));
        verify(processedEventRepository).markProcessed(eventId, "plan.entitlements.changed");
    }

    @Test
    void deactivatesExcessLinksOnQuotaDowngrade() {
        UUID eventId = UUID.randomUUID();
        ProfileId profileId = new ProfileId(UUID.randomUUID());
        Profile profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));

        ProfileLink link1 = new ProfileLink(LinkId.newId(), profileId, LinkTitle.of("L1"), Optional.empty(), LinkUrl.of("https://1.co"), Optional.empty(), 0, true);
        ProfileLink link2 = new ProfileLink(LinkId.newId(), profileId, LinkTitle.of("L2"), Optional.empty(), LinkUrl.of("https://2.co"), Optional.empty(), 1, true);
        ProfileLink link3 = new ProfileLink(LinkId.newId(), profileId, LinkTitle.of("L3"), Optional.empty(), LinkUrl.of("https://3.co"), Optional.empty(), 2, true);

        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(new Entitlements(accountId, 1, 5)));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(profile));
        when(linkRepository.findActiveByProfileId(profile.id())).thenReturn(List.of(link1, link2, link3));

        // Downgrade maxActiveLinks to 2
        useCase.execute(eventId, accountIdRaw, 1, 2);

        verify(linkRepository).save(link3);
        org.assertj.core.api.Assertions.assertThat(link3.isActive()).isFalse();
        verify(processedEventRepository).markProcessed(eventId, "plan.entitlements.changed");
    }
}
