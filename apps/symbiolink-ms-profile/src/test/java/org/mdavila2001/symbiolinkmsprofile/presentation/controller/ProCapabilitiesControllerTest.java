package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ClaimUsernameUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateProfileUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListProfilesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ScheduleLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateProfileCustomizationUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.GatewayIdentityFilter;
import org.mdavila2001.symbiolinkmsprofile.presentation.handler.GlobalExceptionHandler;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class ProCapabilitiesControllerTest {

    private static final String ACCOUNT_HEADER = "X-Account-Id";

    private UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase;
    private ScheduleLinkUseCase scheduleLinkUseCase;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        updateProfileCustomizationUseCase = mock(UpdateProfileCustomizationUseCase.class);
        scheduleLinkUseCase = mock(ScheduleLinkUseCase.class);

        ProfileController profileController = new ProfileController(
                mock(CreateProfileUseCase.class),
                mock(ClaimUsernameUseCase.class),
                mock(ListProfilesUseCase.class),
                updateProfileCustomizationUseCase,
                mock(CreateContentBlockUseCase.class));

        ProfileLinkController linkController = new ProfileLinkController(
                mock(ListLinksUseCase.class),
                mock(CreateLinkUseCase.class),
                mock(UpdateLinkUseCase.class),
                scheduleLinkUseCase);

        mockMvc = MockMvcBuilders.standaloneSetup(profileController, linkController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .addFilters(new GatewayIdentityFilter())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returns403ProblemJsonWhenScheduleLinkCapabilityDenied() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        UUID linkId = UUID.randomUUID();
        when(scheduleLinkUseCase.execute(any()))
                .thenThrow(new CapabilityDeniedException(
                        CapabilityFailure.LINK_SCHEDULE_REJECTED,
                        "Current plan tier does not allow link scheduling."));

        mockMvc.perform(patch("/api/v1/profiles/{profileId}/links/{linkId}/schedule", profileId, linkId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scheduleStart\":\"2026-12-01T10:00:00Z\"}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_LINK_SCHEDULE_REJECTED_403"));
    }

    @Test
    void returns200WithScheduleWindowWhenAllowed() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        UUID linkId = UUID.randomUUID();
        Instant start = Instant.parse("2026-12-01T10:00:00Z");
        when(scheduleLinkUseCase.execute(any()))
                .thenReturn(new LinkView(
                        linkId, profileId, "Link", null, "https://a.co", "https://a.co",
                        0, 0, true, true, 0, start, null));

        mockMvc.perform(patch("/api/v1/profiles/{profileId}/links/{linkId}/schedule", profileId, linkId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scheduleStart\":\"2026-12-01T10:00:00Z\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheduleStart").value("2026-12-01T10:00:00Z"));
    }

    @Test
    void returns403ProblemJsonWhenBrandingHideCapabilityDenied() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        when(updateProfileCustomizationUseCase.updateHideBranding(accountId, profileId, true))
                .thenThrow(new CapabilityDeniedException(
                        CapabilityFailure.BRANDING_HIDE_REJECTED,
                        "Current plan tier does not allow hiding branding."));

        mockMvc.perform(patch("/api/v1/profiles/{id}/branding", profileId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hideBranding\":true}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_BRANDING_HIDE_REJECTED_403"));
    }

    @Test
    void returns200WhenBrandingUpdatedAndTemplateRejectedWith403() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        Profile updated = Profile.restore(
                new ProfileId(profileId), new AccountId(accountId), new DisplayName("Alice"));
        updated.updateHideBranding(true);
        when(updateProfileCustomizationUseCase.updateHideBranding(accountId, profileId, true))
                .thenReturn(ProfileView.from(updated));
        when(updateProfileCustomizationUseCase.selectTemplate(accountId, profileId, "creator"))
                .thenThrow(new CapabilityDeniedException(
                        CapabilityFailure.TEMPLATE_SELECTION_REJECTED,
                        "Current plan tier does not allow premium templates."));

        mockMvc.perform(patch("/api/v1/profiles/{id}/branding", profileId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hideBranding\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hideBranding").value(true));

        mockMvc.perform(patch("/api/v1/profiles/{id}/template", profileId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"creator\"}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_TEMPLATE_SELECTION_REJECTED_403"));
    }
}
