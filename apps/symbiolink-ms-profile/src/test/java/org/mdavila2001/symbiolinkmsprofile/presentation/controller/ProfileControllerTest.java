package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class ProfileControllerTest extends IntegrationTestBase {

    private static final String PROFILES_PATH = "/api/v1/profiles";
    private static final String ACCOUNT_ID_HEADER = "X-Account-Id";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void createsPendingProfileAndReturns201WithLocationHeader() throws Exception {
        UUID accountId = UUID.randomUUID();
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));

        mockMvc.perform(
                        post(PROFILES_PATH)
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"displayName\":\"Mi Perfil\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/v1/profiles/")))
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.displayName").value("Mi Perfil"))
                .andExpect(jsonPath("$.username").value(nullValue()));
    }

    @Test
    void returns403ProblemDetailsWhenAccountReachesProfileLimit() throws Exception {
        UUID accountId = UUID.randomUUID();
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));

        mockMvc.perform(post(PROFILES_PATH).header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isCreated());

        mockMvc.perform(post(PROFILES_PATH).header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("https://errors.symbiolink.io/v1/profile-limit-reached"))
                .andExpect(jsonPath("$.title").value("Profile Limit Reached"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.detail").value("Maximum number of profiles (1) reached for current plan tier."))
                .andExpect(jsonPath("$.instance").value(PROFILES_PATH))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_QUOTA_403"));
    }

    @Test
    void returns409WithRetryAfterWhenEntitlementsProjectionIsNotReady() throws Exception {
        UUID unprovisionedAccountId = UUID.randomUUID();

        mockMvc.perform(post(PROFILES_PATH).header(ACCOUNT_ID_HEADER, unprovisionedAccountId.toString()))
                .andExpect(status().isConflict())
                .andExpect(header().string(HttpHeaders.RETRY_AFTER, "5"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_ENTITLEMENTS_NOT_READY_409"));
    }

    @Test
    void returns422WhenDisplayNameExceeds128Characters() throws Exception {
        UUID accountId = UUID.randomUUID();
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));
        String longName = "a".repeat(129);

        mockMvc.perform(
                        post(PROFILES_PATH)
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"displayName\":\"" + longName + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }
}
