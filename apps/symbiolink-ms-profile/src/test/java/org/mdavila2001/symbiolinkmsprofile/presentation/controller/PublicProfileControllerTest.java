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
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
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

    @Autowired
    private ContentBlockRepository contentBlockRepository;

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
                .andExpect(jsonPath("$.displayName").value("Public Alice"))
                .andExpect(jsonPath("$.blocks").isArray());
    }

    @Test
    void exposesActiveCustomBlocksOnPublicProfile() throws Exception {
        Profile active = Profile.createPending(new AccountId(UUID.randomUUID()), new DisplayName("Blocks Alice"));
        active.claimUsername(Username.of("blocksalice"));
        profileRepository.save(active);

        contentBlockRepository.save(new LeafContentBlock(
                BlockId.newId(), active.id(), Optional.empty(), BlockType.CONTACT, 1, true,
                "{\"label\":\"Contacto\",\"email\":\"blocks@symbiolink.io\"}"));
        contentBlockRepository.save(new LeafContentBlock(
                BlockId.newId(), active.id(), Optional.empty(), BlockType.HEADER, 0, true,
                "{\"heading\":\"Bienvenida\"}"));
        contentBlockRepository.save(new LeafContentBlock(
                BlockId.newId(), active.id(), Optional.empty(), BlockType.HEADER, 2, false,
                "{\"heading\":\"Oculto\"}"));

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "blocksalice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blocks.length()").value(2))
                .andExpect(jsonPath("$.blocks[0].type").value("HEADER"))
                .andExpect(jsonPath("$.blocks[1].type").value("CONTACT"));
    }

    @Test
    void returns410ProblemDetailWithNoindexHeaderForSuspendedProfileWithoutLeakingData() throws Exception {
        Profile suspended = Profile.createPending(
                new AccountId(UUID.randomUUID()), new DisplayName("Confidential Display Name"));
        suspended.claimUsername(Username.of("suspendedbob"));
        suspended.updateDetails(new DisplayName("Confidential Display Name"), Optional.of("Private Bio"));
        suspended.suspend();
        profileRepository.save(suspended);

        mockMvc.perform(get(PUBLIC_PROFILES_PATH + "suspendedbob"))
                .andExpect(status().isGone())
                .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_SUSPENDED_410"))
                .andExpect(jsonPath("$.status").value(410))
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
