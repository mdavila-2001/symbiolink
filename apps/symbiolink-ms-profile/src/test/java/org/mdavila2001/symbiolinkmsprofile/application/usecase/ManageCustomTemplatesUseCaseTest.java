package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CustomTemplateView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CustomTemplateNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter.JacksonCustomTemplateTokensCodecAdapter;

class ManageCustomTemplatesUseCaseTest {

    private CustomTemplateRepository customTemplateRepository;
    private EntitlementsRepository entitlementsRepository;
    private ProfileRepository profileRepository;
    private TemplatePolicyRepository templatePolicyRepository;
    private ManageCustomTemplatesUseCase useCase;

    private UUID accountRaw;
    private AccountId accountId;
    private Map<String, Object> validTokens;

    @BeforeEach
    void setUp() {
        customTemplateRepository = mock(CustomTemplateRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        profileRepository = mock(ProfileRepository.class);
        templatePolicyRepository = mock(TemplatePolicyRepository.class);
        when(templatePolicyRepository.findByThemeId("dark"))
                .thenReturn(Optional.of(new TemplatePolicy("dark", false, true, 1L)));
        when(templatePolicyRepository.findByThemeId("obsidian-neon"))
                .thenReturn(Optional.of(new TemplatePolicy("obsidian-neon", true, true, 1L)));
        when(templatePolicyRepository.findByThemeId("retired"))
                .thenReturn(Optional.of(new TemplatePolicy("retired", false, false, 1L)));
        useCase = new ManageCustomTemplatesUseCase(
                customTemplateRepository,
                entitlementsRepository,
                profileRepository,
                new JacksonCustomTemplateTokensCodecAdapter(new ObjectMapper()),
                templatePolicyRepository);

        accountRaw = UUID.randomUUID();
        accountId = new AccountId(accountRaw);
        validTokens = Map.of(
                "global", Map.of(
                        "fontFamily", "Inter, sans-serif",
                        "backgroundColor", "#05070E",
                        "textColor", "#F8FAFC",
                        "accentColor", "#38BDF8"),
                "card", Map.of(
                        "backgroundColor", "#0F172A",
                        "textColor", "#F8FAFC",
                        "borderWidth", "1px",
                        "borderColor", "#1E3A5F",
                        "borderRadius", "12px",
                        "shadow", "none"),
                "button", Map.of(
                        "variant", "SOLID",
                        "backgroundColor", "#38BDF8",
                        "textColor", "#05070E",
                        "borderColor", "#38BDF8",
                        "borderWidth", "1px",
                        "borderRadius", "8px",
                        "hoverBackgroundColor", "#0EA5E9",
                        "hoverTextColor", "#05070E",
                        "hoverBorderColor", "#0EA5E9",
                        "hoverScale", 1.02),
                "avatar", Map.of("borderRadius", "9999px", "borderWidth", "2px", "borderColor", "#38BDF8"),
                "animation", Map.of("enabled", true, "type", "FADE", "durationMs", 200));
    }

    @Test
    void rejectsBasicoAccountFromCreatingCustomTemplatesWith403Failure() {
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(0L);

        assertThatThrownBy(() -> useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Mi Canva", "minimal", validTokens)))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.CUSTOM_TEMPLATE_QUOTA_REJECTED);
    }

    @Test
    void rejectsUnknownInactiveAndOversizedBaseTemplates() {
        Entitlements ultra = new Entitlements(accountId, "ULTRA", 20, -1, true, true, true, true, 5);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(ultra));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(0L);

        for (String base : new String[] {"ghost-theme", "retired", "x".repeat(65)}) {
            assertThatThrownBy(() -> useCase.create(
                    new CreateCustomTemplateCommand(accountRaw, "Mi Canva", base, validTokens)))
                    .isInstanceOf(InvalidCustomTemplateException.class);
        }
    }

    @Test
    void rejectsPremiumBaseTemplateForAnAccountWithoutPremiumTemplates() {
        Entitlements noPremium = new Entitlements(accountId, "PRO", 10, -1, false, true, true, true, 1);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(noPremium));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(0L);

        assertThatThrownBy(() -> useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Mi Canva", "obsidian-neon", validTokens)))
                .isInstanceOf(CapabilityDeniedException.class);
    }

    @Test
    void enforcesProQuotaOneAndUltraQuotaFive() {
        Entitlements pro = new Entitlements(accountId, "PRO", 10, -1, true, true, true, true, 1);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(pro));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(0L, 1L);
        when(customTemplateRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CustomTemplateView first = useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Canva PRO 1", "dark", validTokens));
        assertThat(first.name()).isEqualTo("Canva PRO 1");
        assertThat(first.active()).isTrue();

        assertThatThrownBy(() -> useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Canva PRO 2", "dark", validTokens)))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.CUSTOM_TEMPLATE_QUOTA_REJECTED);

        Entitlements ultra = new Entitlements(accountId, "ULTRA", 20, -1, true, true, true, true, 5);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(ultra));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(4L, 5L);

        CustomTemplateView fifth = useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Canva Ultra 5", "obsidian-neon", validTokens));
        assertThat(fifth.baseTemplateId()).isEqualTo("obsidian-neon");

        assertThatThrownBy(() -> useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Canva Ultra 6", "obsidian-neon", validTokens)))
                .isInstanceOf(CapabilityDeniedException.class);
    }

    @Test
    void enforcesAntiIdorAndDetachesDeletedCustomTemplateFromOwnedProfiles() {
        UUID otherTemplateRaw = UUID.randomUUID();
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(new Entitlements(accountId, "ULTRA", 20, -1, true, true, true, true, 5)));
        when(customTemplateRepository.findByIdAndAccountId(new CustomTemplateId(otherTemplateRaw), accountId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.update(
                new UpdateCustomTemplateCommand(accountRaw, otherTemplateRaw, "Hijack", "minimal", validTokens)))
                .isInstanceOf(CustomTemplateNotFoundException.class);

        CustomTemplate owned = CustomTemplate.create(accountId, "Mi Tema", "minimal", "{}", Instant.now());
        Profile profile = Profile.createPending(accountId, new DisplayName("Ana"));
        profile.assignCustomTemplate(owned.id(), "minimal");
        when(customTemplateRepository.findByIdAndAccountId(owned.id(), accountId))
                .thenReturn(Optional.of(owned));
        when(profileRepository.findByAccountId(accountId)).thenReturn(List.of(profile));

        useCase.delete(accountRaw, owned.id().value());

        assertThat(profile.customTemplateId()).isEmpty();
        verify(profileRepository).save(profile);
        verify(customTemplateRepository).deleteByIdAndAccountId(owned.id(), accountId);
    }

    @Test
    void rejectsUnsafeCssOrInvalidHexInTokens() {
        Entitlements ultra = new Entitlements(accountId, "ULTRA", 20, -1, true, true, true, true, 5);
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(ultra));
        when(customTemplateRepository.countActiveByAccountId(accountId)).thenReturn(0L);

        Map<String, Object> badTokens = Map.of(
                "global", Map.of(
                        "fontFamily", "Inter; background:url(javascript:alert(1))",
                        "backgroundColor", "#05070E",
                        "textColor", "#F8FAFC",
                        "accentColor", "#38BDF8"),
                "card", validTokens.get("card"),
                "button", validTokens.get("button"),
                "avatar", validTokens.get("avatar"),
                "animation", validTokens.get("animation"));

        assertThatThrownBy(() -> useCase.create(
                new CreateCustomTemplateCommand(accountRaw, "Unsafe", "minimal", badTokens)))
                .isInstanceOf(InvalidCustomTemplateException.class);
    }
}
