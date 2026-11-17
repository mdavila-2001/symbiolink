package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class PublicProfileControllerTest extends IntegrationTestBase {

    private static final String PUBLIC_PROFILES_PATH = "/api/v1/public/profiles/";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ProfileRepository profileRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void returnsOkForActivePublicProfile() throws Exception {
        Profile active = Profile.createPending(new AccountId(UUID.randomUUID()), new DisplayName("Public Alice"));
        active.claimUsername(Username.of("publicalice"));
        profileRepository.save(active);

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "publicalice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("publicalice"))
                .andExpect(jsonPath("$.displayName").value("Public Alice"));
    }

    @Test
    void returns404ProblemDetailWithNoindexHeaderForSuspendedProfileWithoutLeakingData() throws Exception {
        Profile suspended = Profile.createPending(
                new AccountId(UUID.randomUUID()), new DisplayName("Confidential Display Name"));
        suspended.claimUsername(Username.of("suspendedbob"));
        suspended.updateDetails(new DisplayName("Confidential Display Name"), Optional.of("Private Bio"));
        suspended.suspend();
        profileRepository.save(suspended);

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "suspendedbob"))
                .andExpect(status().isNotFound())
                .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_NOT_FOUND_404"))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(content().string(not(containsString("Confidential Display Name"))))
                .andExpect(content().string(not(containsString("Private Bio"))));
    }

    @Test
    void returns404ProblemDetailForPendingAndUnknownProfiles() throws Exception {
        Profile pending = Profile.createPending(new AccountId(UUID.randomUUID()), new DisplayName("Pending User"));
        Profile restoredPending = pending.restoreLifecycle(
                Optional.of(Username.of("pendingcarol")), ProfileStatus.PENDING, 0L);
        profileRepository.save(restoredPending);

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "pendingcarol"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_NOT_FOUND_404"));

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "doesnotexist"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_NOT_FOUND_404"));
    }
}
