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
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;

class SyncEntitlementsUseCaseTest {

    private EntitlementsRepository entitlementsRepository;
    private ProcessedEventRepository processedEventRepository;
    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private TemplatePolicyRepository templatePolicyRepository;
    private SyncEntitlementsUseCase useCase;

    private UUID accountIdRaw;
    private AccountId accountId;

    @BeforeEach
    void setUp() {
        entitlementsRepository = mock(EntitlementsRepository.class);
        processedEventRepository = mock(ProcessedEventRepository.class);
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        templatePolicyRepository = mock(TemplatePolicyRepository.class);
        when(templatePolicyRepository.findByThemeId("dark"))
                .thenReturn(Optional.of(new TemplatePolicy("dark", false, true, 1L)));
        when(templatePolicyRepository.findByThemeId("creator"))
                .thenReturn(Optional.of(new TemplatePolicy("creator", true, true, 1L)));

        useCase = new SyncEntitlementsUseCase(
                entitlementsRepository,
                processedEventRepository,
                new ProfileLinkQuotaEnforcer(profileRepository, linkRepository, templatePolicyRepository));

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

    @Test
    void fullDowngradeCascadeResetsBrandingThemeSchedulesAndKeepsFirstFiveActiveLinksAcrossAccountProfiles() {
        UUID eventId = UUID.randomUUID();
        ProfileId p1Id = new ProfileId(UUID.randomUUID());
        Profile p1 = Profile.restore(p1Id, accountId, new DisplayName("P1"));
        p1.selectTemplate("creator");
        p1.updateHideBranding(true);

        ProfileId p2Id = new ProfileId(UUID.randomUUID());
        Profile p2 = Profile.restore(p2Id, accountId, new DisplayName("P2"));
        p2.selectTemplate("dark");
        p2.updateHideBranding(true);

        java.time.Instant start = java.time.Instant.parse("2026-11-16T00:00:00Z");
        java.time.Instant end = java.time.Instant.parse("2026-11-20T00:00:00Z");

        java.util.List<ProfileLink> eightActiveLinks = new java.util.ArrayList<>();
        for (int i = 0; i < 8; i++) {
            ProfileLink link = new ProfileLink(
                    LinkId.newId(),
                    p1Id,
                    LinkTitle.of("Link " + i),
                    Optional.empty(),
                    LinkUrl.of("https://symbiolink.io/" + i),
                    Optional.empty(),
                    i,
                    true,
                    i < 2 ? Optional.of(start) : Optional.empty(),
                    i < 2 ? Optional.of(end) : Optional.empty());
            eightActiveLinks.add(link);
        }
        ProfileLink inactiveScheduled = new ProfileLink(
                LinkId.newId(),
                p1Id,
                LinkTitle.of("Inactive Scheduled"),
                Optional.empty(),
                LinkUrl.of("https://symbiolink.io/inactive"),
                Optional.empty(),
                8,
                false,
                Optional.of(start),
                Optional.empty());

        java.util.List<ProfileLink> allP1Links = new java.util.ArrayList<>(eightActiveLinks);
        allP1Links.add(inactiveScheduled);

        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(p1, p2));
        when(linkRepository.findByProfileId(p1Id)).thenReturn(allP1Links);
        when(linkRepository.findActiveByProfileId(p1Id)).thenReturn(eightActiveLinks);
        when(linkRepository.findByProfileId(p2Id)).thenReturn(List.of());
        when(linkRepository.findActiveByProfileId(p2Id)).thenReturn(List.of());

        useCase.execute(eventId, Entitlements.basicFor(accountId));

        org.assertj.core.api.Assertions.assertThat(p1.isHideBranding()).isFalse();
        org.assertj.core.api.Assertions.assertThat(p1.themeId()).isEqualTo("minimal");
        org.assertj.core.api.Assertions.assertThat(p2.isHideBranding()).isFalse();
        org.assertj.core.api.Assertions.assertThat(p2.themeId()).isEqualTo("dark");
        verify(profileRepository).save(p1);
        verify(profileRepository).save(p2);

        for (int i = 0; i < 8; i++) {
            ProfileLink link = eightActiveLinks.get(i);
            org.assertj.core.api.Assertions.assertThat(link.hasSchedule()).isFalse();
            org.assertj.core.api.Assertions.assertThat(link.isActive()).isEqualTo(i < 5);
        }
        org.assertj.core.api.Assertions.assertThat(inactiveScheduled.hasSchedule()).isFalse();
        org.assertj.core.api.Assertions.assertThat(inactiveScheduled.isActive()).isFalse();
        verify(linkRepository, never()).delete(any());
    }

    @Test
    void upgradeEventPreservesAllProfileCustomizationsAndLinks() {
        UUID eventId = UUID.randomUUID();
        ProfileId p1Id = new ProfileId(UUID.randomUUID());
        Profile p1 = Profile.restore(p1Id, accountId, new DisplayName("Pro User"));
        p1.selectTemplate("creator");
        p1.updateHideBranding(true);

        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(p1));

        Entitlements pro = new Entitlements(accountId, "PRO", 10, -1, true, true, true, true);
        useCase.execute(eventId, pro);

        org.assertj.core.api.Assertions.assertThat(p1.isHideBranding()).isTrue();
        org.assertj.core.api.Assertions.assertThat(p1.themeId()).isEqualTo("creator");
        verify(profileRepository, never()).save(any());
        verify(linkRepository, never()).save(any());
    }

    @Test
    void ultraToProDowngradeKeepsNewestCustomTemplateAndDeactivatesExcess() {
        CustomTemplateRepository customRepo = mock(CustomTemplateRepository.class);
        SyncEntitlementsUseCase withCustomUseCase = new SyncEntitlementsUseCase(
                entitlementsRepository,
                processedEventRepository,
                new ProfileLinkQuotaEnforcer(profileRepository, linkRepository, templatePolicyRepository, customRepo));

        java.time.Instant now = java.time.Instant.now();
        CustomTemplate newest = CustomTemplate.create(accountId, "Newest", "dark", "{}", now);
        CustomTemplate older = CustomTemplate.create(accountId, "Older", "minimal", "{}", now.minusSeconds(60));
        Profile profileWithOlder = Profile.restore(new ProfileId(UUID.randomUUID()), accountId, new DisplayName("U1"));
        profileWithOlder.assignCustomTemplate(older.id(), "minimal");

        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.empty());
        when(customRepo.findActiveByAccountIdOrderByUpdatedDesc(accountId)).thenReturn(List.of(newest, older));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(profileWithOlder));

        Entitlements pro = new Entitlements(accountId, "PRO", 10, -1, true, true, true, true, 1);
        withCustomUseCase.execute(eventId, pro);

        org.assertj.core.api.Assertions.assertThat(newest.isActive()).isTrue();
        org.assertj.core.api.Assertions.assertThat(older.isActive()).isFalse();
        org.assertj.core.api.Assertions.assertThat(profileWithOlder.customTemplateId()).isEmpty();
        verify(customRepo).save(older);
        verify(customRepo, never()).save(newest);
        verify(profileRepository).save(profileWithOlder);
    }

    @Test
    void proToBasicoDowngradeDeactivatesAllCustomTemplatesAndResetsPremiumTheme() {
        CustomTemplateRepository customRepo = mock(CustomTemplateRepository.class);
        SyncEntitlementsUseCase withCustomUseCase = new SyncEntitlementsUseCase(
                entitlementsRepository,
                processedEventRepository,
                new ProfileLinkQuotaEnforcer(profileRepository, linkRepository, templatePolicyRepository, customRepo));

        CustomTemplate only = CustomTemplate.create(accountId, "Canva 1", "creator", "{}", java.time.Instant.now());
        Profile profile = Profile.restore(new ProfileId(UUID.randomUUID()), accountId, new DisplayName("U2"));
        profile.assignCustomTemplate(only.id(), "creator");

        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.empty());
        when(customRepo.findActiveByAccountIdOrderByUpdatedDesc(accountId)).thenReturn(List.of(only));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(profile));

        withCustomUseCase.execute(eventId, Entitlements.basicFor(accountId));

        org.assertj.core.api.Assertions.assertThat(only.isActive()).isFalse();
        org.assertj.core.api.Assertions.assertThat(profile.customTemplateId()).isEmpty();
        org.assertj.core.api.Assertions.assertThat(profile.themeId()).isEqualTo("minimal");
        verify(customRepo).save(only);
        verify(profileRepository).save(profile);
    }
}
