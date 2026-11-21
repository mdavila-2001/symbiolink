package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class SocialLinksControllerTest extends IntegrationTestBase {

    private static final String ACCOUNT_ID_HEADER = "X-Account-Id";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private ContentBlockRepository contentBlockRepository;

    @Autowired
    private TemplatePolicyRepository templatePolicyRepository;

    @Autowired
    private RabbitTemplate rabbitTemplate;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void savesReordersClearsAndExposesSocialLinksInPublicProfile() throws Exception {
        AccountId owner = new AccountId(UUID.randomUUID());
        Profile profile = createActiveProfile(owner, "alice-social");

        mockMvc.perform(put("/api/v1/profiles/" + profile.id().value() + "/social-links")
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "socialLinks": [
                                    { "platform": "github", "url": "https://github.com/alice" },
                                    { "platform": "snapchat", "url": "https://snapchat.com/add/alice" }
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks.length()").value(2))
                .andExpect(jsonPath("$.socialLinks[0].platform").value("github"))
                .andExpect(jsonPath("$.socialLinks[0].iconKey").value("github"))
                .andExpect(jsonPath("$.socialLinks[1].platform").value("snapchat"))
                .andExpect(jsonPath("$.socialLinks[1].iconKey").value("snapchat"));

        assertThat(contentBlockRepository.findByProfileIdAndType(profile.id(), BlockType.SOCIALS_GROUP))
                .hasSize(1);

        mockMvc.perform(get("/api/v1/profiles/" + profile.id().value() + "/social-links")
                        .header(ACCOUNT_ID_HEADER, owner.value().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks[0].url").value("https://github.com/alice"));

        mockMvc.perform(get("/api/v1/public/profiles/alice-social"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks.length()").value(2))
                .andExpect(jsonPath("$.socialLinks[0].platform").value("github"))
                .andExpect(jsonPath("$.socialLinks[1].platform").value("snapchat"));

        mockMvc.perform(put("/api/v1/profiles/" + profile.id().value() + "/social-links")
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "socialLinks": [
                                    { "platform": "youtube", "url": "https://youtube.com/@alice" }
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks.length()").value(1))
                .andExpect(jsonPath("$.socialLinks[0].platform").value("youtube"));

        assertThat(contentBlockRepository.findByProfileIdAndType(profile.id(), BlockType.SOCIALS_GROUP))
                .hasSize(1);

        mockMvc.perform(put("/api/v1/profiles/" + profile.id().value() + "/social-links")
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks").isEmpty());

        assertThat(contentBlockRepository.findByProfileIdAndType(profile.id(), BlockType.SOCIALS_GROUP))
                .isEmpty();

        mockMvc.perform(get("/api/v1/public/profiles/alice-social"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.socialLinks").isEmpty());
    }

    @Test
    void enforcesValidationRulesAntiIdorAndSuspendedHiding() throws Exception {
        AccountId owner = new AccountId(UUID.randomUUID());
        AccountId attacker = new AccountId(UUID.randomUUID());
        Profile profile = createActiveProfile(owner, "bob-guarded");
        String path = "/api/v1/profiles/" + profile.id().value() + "/social-links";

        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[{\"platform\":\"github\",\"url\":\"http://github.com/bob\"}]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[{\"platform\":\"github\",\"url\":\"javascript:alert(1)\"}]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[{\"platform\":\"unknown_source\",\"url\":\"https://example.com/bob\"}]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        String nineItems = IntStream.range(0, 9)
                .mapToObj(i -> "{\"platform\":\"github\",\"url\":\"https://github.com/u" + i + "\"}")
                .collect(Collectors.joining(","));
        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[" + nineItems + "]}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, attacker.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[{\"platform\":\"github\",\"url\":\"https://github.com/pwn\"}]}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_ACCESS_DENIED_403"));

        mockMvc.perform(get("/api/v1/profiles/not-a-uuid/social-links")
                        .header(ACCOUNT_ID_HEADER, owner.value().toString()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ERR_PROFILE_ACCESS_DENIED_403"));

        mockMvc.perform(put(path)
                        .header(ACCOUNT_ID_HEADER, owner.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"socialLinks\":[{\"platform\":\"github\",\"url\":\"https://github.com/bob\"}]}"))
                .andExpect(status().isOk());

        profile.suspend();
        profileRepository.save(profile);

        mockMvc.perform(get("/api/v1/public/profiles/bob-guarded"))
                .andExpect(status().isGone())
                .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
    }

    @Test
    void enforcesDynamicTemplatePoliciesAndVersionOrderingEndToEnd() throws Exception {
        AccountId basicAccount = new AccountId(UUID.randomUUID());
        Profile profile = createActiveProfile(basicAccount, "carol-themes");
        String templatePath = "/api/v1/profiles/" + profile.id().value() + "/template";

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"creator\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"unknown-theme\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"dark\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value("dark"));

        UUID promoteEventId = UUID.randomUUID();
        rabbitTemplate.convertAndSend(
                TOPIC_EXCHANGE,
                TEMPLATE_POLICY_CHANGED_ROUTING_KEY,
                new TemplateDeactivatedEvent(
                        promoteEventId,
                        "template.policy.changed",
                        "creator",
                        Instant.now(),
                        new TemplateDeactivatedEvent.Payload("creator", null, false, true, 2L)));

        Awaitility.await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            TemplatePolicy policy = templatePolicyRepository.findByThemeId("creator").orElseThrow();
            assertThat(policy.isPremium()).isFalse();
            assertThat(policy.version()).isEqualTo(2L);
        });

        UUID staleEventId = UUID.randomUUID();
        rabbitTemplate.convertAndSend(
                TOPIC_EXCHANGE,
                TEMPLATE_POLICY_CHANGED_ROUTING_KEY,
                new TemplateDeactivatedEvent(
                        staleEventId,
                        "template.policy.changed",
                        "creator",
                        Instant.now(),
                        new TemplateDeactivatedEvent.Payload("creator", null, true, true, 1L)));

        Awaitility.await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            TemplatePolicy policy = templatePolicyRepository.findByThemeId("creator").orElseThrow();
            assertThat(policy.isPremium()).isFalse();
            assertThat(policy.version()).isEqualTo(2L);
        });

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"creator\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"dark\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value("dark"));

        UUID deactivateEventId = UUID.randomUUID();
        rabbitTemplate.convertAndSend(
                TOPIC_EXCHANGE,
                TEMPLATE_DEACTIVATED_ROUTING_KEY,
                new TemplateDeactivatedEvent(
                        deactivateEventId,
                        "template.deactivated",
                        "creator",
                        Instant.now(),
                        new TemplateDeactivatedEvent.Payload("creator", "minimal")));

        Awaitility.await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            assertThat(templatePolicyRepository.findByThemeId("creator").orElseThrow().active())
                    .isFalse();
            // BASICO never held "creator", so deactivating it leaves the profile on its free theme.
            assertThat(profileRepository.findById(profile.id()).orElseThrow().themeId())
                    .isEqualTo("dark");
        });

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"creator\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        mockMvc.perform(patch(templatePath)
                        .header(ACCOUNT_ID_HEADER, basicAccount.value().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"themeId\":\"minimal\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value("minimal"));
    }

    private Profile createActiveProfile(AccountId accountId, String rawUsername) {
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(accountId));
        Profile profile = Profile.createPending(accountId, new DisplayName("Test Creator"));
        profile.claimUsername(Username.of(rawUsername));
        return profileRepository.save(profile);
    }
}
