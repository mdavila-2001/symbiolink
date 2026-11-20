package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class ProfileControllerTest extends IntegrationTestBase {

    private static final String PROFILES_PATH = "/api/v1/profiles";
    private static final String ACCOUNT_ID_HEADER = "X-Account-Id";
    private static final String ACCESS_DENIED_DETAIL =
            "Access denied: profile does not exist or does not belong to the authenticated account.";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    @Autowired
    private ProfileRepository profileRepository;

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

    @Test
    void claimsNormalizedUsernameOnOwnPendingProfileAndReturns200Active() throws Exception {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = profileRepository.save(
                Profile.createPending(accountId, DisplayName.defaultName()));

        mockMvc.perform(
                        post(claimPath(profile.id().value().toString()))
                                .header(ACCOUNT_ID_HEADER, accountId.value().toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\":\"  Seba_Dev \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(profile.id().value().toString()))
                .andExpect(jsonPath("$.username").value("seba_dev"))
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void returnsIdentical403ForForeignProfileNonExistentIdAndMalformedId() throws Exception {
        AccountId accountA = new AccountId(UUID.randomUUID());
        AccountId accountB = new AccountId(UUID.randomUUID());
        Profile profileA = profileRepository.save(
                Profile.createPending(accountA, DisplayName.defaultName()));

        assertAccessDenied403(claimPath(profileA.id().value().toString()), accountB.value());
        assertAccessDenied403(claimPath(UUID.randomUUID().toString()), accountB.value());
        assertAccessDenied403(claimPath("not-a-uuid"), accountB.value());

        Profile unchanged = profileRepository
                .findByIdAndAccountId(profileA.id(), accountA)
                .orElseThrow();
        assertThat(unchanged.status()).isEqualTo(ProfileStatus.PENDING);
        assertThat(unchanged.username()).isEmpty();
    }

    @Test
    void returns409InvalidStateWhenClaimingOnAlreadyActiveProfile() throws Exception {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = profileRepository.save(
                Profile.createPending(accountId, DisplayName.defaultName()));
        String path = claimPath(profile.id().value().toString());

        mockMvc.perform(
                        post(path)
                                .header(ACCOUNT_ID_HEADER, accountId.value().toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\":\"first_slug\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(
                        post(path)
                                .header(ACCOUNT_ID_HEADER, accountId.value().toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\":\"second_slug\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_STATE_409"));
    }

    @Test
    void returns422WhenClaimingInvalidUsernameFormat() throws Exception {
        AccountId accountId = new AccountId(UUID.randomUUID());
        Profile profile = profileRepository.save(
                Profile.createPending(accountId, DisplayName.defaultName()));

        mockMvc.perform(
                        post(claimPath(profile.id().value().toString()))
                                .header(ACCOUNT_ID_HEADER, accountId.value().toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\":\"ab\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_USERNAME_INVALID_422"));
    }

    @Test
    void allowsOnlyOne200AndRejectsOtherWith409WhenTwoAccountsClaimSameUsernameInParallel()
            throws Exception {
        AccountId accountA = new AccountId(UUID.randomUUID());
        AccountId accountB = new AccountId(UUID.randomUUID());
        Profile profileA = profileRepository.save(
                Profile.createPending(accountA, DisplayName.defaultName()));
        Profile profileB = profileRepository.save(
                Profile.createPending(accountB, DisplayName.defaultName()));
        String contestedSlug = "race_" + UUID.randomUUID().toString().substring(0, 8);

        List<Integer> statuses = executeParallelClaim(
                profileA, profileB, contestedSlug);

        assertThat(statuses).containsExactlyInAnyOrder(
                HttpStatus.OK.value(),
                HttpStatus.CONFLICT.value());
    }

    @Test
    void createBlockReturns201WithBodyAndLocationAndRejectsInvalidOrForeignInput() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID otherAccountId = UUID.randomUUID();
        Profile ownedProfile = profileRepository.save(
                Profile.createPending(new AccountId(accountId), DisplayName.defaultName()));
        Profile otherProfile = profileRepository.save(
                Profile.createPending(new AccountId(otherAccountId), DisplayName.defaultName()));

        MvcResult containerResult = mockMvc.perform(
                        post(PROFILES_PATH + "/" + ownedProfile.id().value() + "/blocks")
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"type\":\"CONTAINER\",\"sortOrder\":0,\"configuration\":\"{\\\"cols\\\":2}\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION,
                        startsWith("/api/v1/profiles/" + ownedProfile.id().value() + "/blocks/")))
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.type").value("CONTAINER"))
                .andReturn();

        String createdBlockJson = containerResult.getResponse().getContentAsString();
        String foreignBlockId = JsonPath.read(createdBlockJson, "$.id");

        mockMvc.perform(
                        post(PROFILES_PATH + "/" + otherProfile.id().value() + "/blocks")
                                .header(ACCOUNT_ID_HEADER, otherAccountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"parentBlockId\":\"" + foreignBlockId
                                        + "\",\"type\":\"HEADER\",\"sortOrder\":0,\"configuration\":\"{}\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_ACCESS_DENIED_403"));

        mockMvc.perform(
                        post(PROFILES_PATH + "/" + ownedProfile.id().value() + "/blocks")
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"type\":\"INVALID_BLOCK\",\"sortOrder\":0,\"configuration\":\"{}\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(
                        post(PROFILES_PATH + "/" + ownedProfile.id().value() + "/blocks")
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"type\":\"HEADER\",\"sortOrder\":0,\"configuration\":\"not-json\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(
                        put(PROFILES_PATH + "/" + ownedProfile.id().value() + "/links/reorder")
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    @Test
    void managesCustomContentBlocksLifecycleAndRejectsUnsafeAvatarUrls() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID strangerAccountId = UUID.randomUUID();
        Profile owned = profileRepository.save(
                Profile.createPending(new AccountId(accountId), DisplayName.defaultName()));
        String blocksPath = PROFILES_PATH + "/" + owned.id().value() + "/blocks";

        MvcResult headerRes = mockMvc.perform(post(blocksPath)
                        .header(ACCOUNT_ID_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"HEADER\",\"sortOrder\":0,\"configuration\":\"{\\\"heading\\\":\\\"Intro\\\"}\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String headerId = JsonPath.read(headerRes.getResponse().getContentAsString(), "$.id");

        MvcResult contactRes = mockMvc.perform(post(blocksPath)
                        .header(ACCOUNT_ID_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"CONTACT\",\"sortOrder\":1,"
                                + "\"configuration\":\"{\\\"label\\\":\\\"Email\\\",\\\"email\\\":\\\"a@symbiolink.io\\\"}\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String contactId = JsonPath.read(contactRes.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get(blocksPath).header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(patch(blocksPath + "/" + headerId)
                        .header(ACCOUNT_ID_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(put(blocksPath + "/reorder")
                        .header(ACCOUNT_ID_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockIds\":[\"" + contactId + "\",\"" + headerId + "\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(contactId))
                .andExpect(jsonPath("$[0].sortOrder").value(0));

        mockMvc.perform(delete(blocksPath + "/" + headerId)
                        .header(ACCOUNT_ID_HEADER, strangerAccountId.toString()))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete(blocksPath + "/" + headerId)
                        .header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isNoContent());

        mockMvc.perform(patch(PROFILES_PATH + "/" + owned.id().value() + "/avatar")
                        .header(ACCOUNT_ID_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"avatarUrl\":\"javascript:alert(1)\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    private void assertAccessDenied403(String path, UUID callerAccountId) throws Exception {
        mockMvc.perform(
                        post(path)
                                .header(ACCOUNT_ID_HEADER, callerAccountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"username\":\"valid_slug\"}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_ACCESS_DENIED_403"))
                .andExpect(jsonPath("$.title").value("Profile Access Denied"))
                .andExpect(jsonPath("$.detail").value(ACCESS_DENIED_DETAIL));
    }

    private record LatchPair(CountDownLatch ready, CountDownLatch start) {
    }

    private List<Integer> executeParallelClaim(
            Profile profileA,
            Profile profileB,
            String slug) throws Exception {
        LatchPair latches = new LatchPair(new CountDownLatch(2), new CountDownLatch(1));
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            Future<Integer> first = executor.submit(claimTask(profileA, slug, latches));
            Future<Integer> second = executor.submit(claimTask(profileB, slug, latches));
            latches.ready().await();
            latches.start().countDown();
            return List.of(first.get(), second.get());
        }
    }

    private Callable<Integer> claimTask(
            Profile profile,
            String slug,
            LatchPair latches) {
        return () -> {
            latches.ready().countDown();
            latches.start().await();
            MvcResult result = mockMvc.perform(
                            post(claimPath(profile.id().value().toString()))
                                    .header(ACCOUNT_ID_HEADER, profile.accountId().value().toString())
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"username\":\"" + slug + "\"}"))
                    .andReturn();
            return result.getResponse().getStatus();
        };
    }

    private String claimPath(String rawId) {
        return PROFILES_PATH + "/" + rawId + "/claim-username";
    }
}
