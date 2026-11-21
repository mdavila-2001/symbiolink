package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventRecorder;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxRecord;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter.JacksonSocialLinksCodecAdapter;
import org.mockito.ArgumentCaptor;

class ResolveGoLinkUseCaseTest {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private LinkRepository linkRepository;
    private ProfileRepository profileRepository;
    private ProfileOutboxService outboxService;
    private ContentBlockRepository contentBlockRepository;
    private SocialLinksCodec socialLinksCodec;
    private ResolveGoLinkUseCase useCase;

    private UUID linkIdRaw;
    private LinkId linkId;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        linkRepository = mock(LinkRepository.class);
        profileRepository = mock(ProfileRepository.class);
        outboxService = mock(ProfileOutboxService.class);
        contentBlockRepository = mock(ContentBlockRepository.class);
        socialLinksCodec = new JacksonSocialLinksCodecAdapter(OBJECT_MAPPER);
        useCase = new ResolveGoLinkUseCase(
                linkRepository,
                profileRepository,
                new OutboxEventRecorder(outboxService, OBJECT_MAPPER),
                contentBlockRepository,
                socialLinksCodec);

        linkIdRaw = UUID.randomUUID();
        linkId = new LinkId(linkIdRaw);
        profileId = new ProfileId(UUID.randomUUID());
    }

    private Profile profileWithStatus(ProfileStatus status) {
        return Profile.restore(profileId, new AccountId(UUID.randomUUID()), DisplayName.defaultName())
                .restoreLifecycle(Optional.of(Username.of("alice")), status, 1L);
    }

    @Test
    void resolvesActiveLinkRecordsOutboxEventAndReturnsUrl() throws Exception {
        String rawUrl = "https://mysite.com/path?a=1&b=2";
        ProfileLink link = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("My Site"),
                Optional.empty(),
                LinkUrl.of(rawUrl),
                Optional.empty(),
                0,
                true);

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profileWithStatus(ProfileStatus.ACTIVE)));

        String targetUrl = useCase.execute(linkIdRaw);

        assertThat(targetUrl).isEqualTo(rawUrl);

        ArgumentCaptor<OutboxRecord> recordCaptor = ArgumentCaptor.forClass(OutboxRecord.class);
        verify(outboxService).recordEvent(recordCaptor.capture());

        OutboxRecord recorded = recordCaptor.getValue();
        assertThat(recorded.aggregateType()).isEqualTo("LINK");
        assertThat(recorded.aggregateId()).isEqualTo(linkIdRaw.toString());
        assertThat(recorded.eventType()).isEqualTo("analytics.link.clicked");
        JsonNode json = OBJECT_MAPPER.readTree(recorded.payloadJson());
        assertThat(json.get("linkId").asText()).isEqualTo(linkIdRaw.toString());
        assertThat(json.get("profileId").asText()).isEqualTo(profileId.value().toString());
        assertThat(json.get("targetUrl").asText()).isEqualTo(rawUrl);
        assertThat(json.get("targetType").asText()).isEqualTo("LINK");
        assertThat(json.get("timestamp").asText()).isNotBlank();
    }

    @Test
    void throwsLinkNotFoundExceptionWhenLinkIsInactive() {
        ProfileLink inactiveLink = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("My Site"),
                Optional.empty(),
                LinkUrl.of("https://mysite.com"),
                Optional.empty(),
                0,
                false);

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(inactiveLink));

        assertThatThrownBy(() -> useCase.execute(linkIdRaw))
                .isInstanceOf(LinkNotFoundException.class);

        verify(outboxService, never()).recordEvent(any());
    }

    @Test
    void throwsLinkNotFoundExceptionWhenLinkDoesNotExist() {
        when(linkRepository.findById(linkId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(linkIdRaw))
                .isInstanceOf(LinkNotFoundException.class);

        verify(outboxService, never()).recordEvent(any());
    }

    @Test
    void throwsLinkNotFoundExceptionAndSkipsOutboxWhenProfileIsNotActive() {
        ProfileLink activeLink = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("My Site"),
                Optional.empty(),
                LinkUrl.of("https://mysite.com"),
                Optional.empty(),
                0,
                true);

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(activeLink));
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profileWithStatus(ProfileStatus.SUSPENDED)));

        assertThatThrownBy(() -> useCase.execute(linkIdRaw))
                .isInstanceOf(LinkNotFoundException.class);

        verify(outboxService, never()).recordEvent(any());
    }

    @Test
    void throwsLinkNotFoundExceptionAndSkipsOutboxWhenProfileDoesNotExist() {
        ProfileLink activeLink = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("My Site"),
                Optional.empty(),
                LinkUrl.of("https://mysite.com"),
                Optional.empty(),
                0,
                true);

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(activeLink));
        when(profileRepository.findById(profileId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(linkIdRaw))
                .isInstanceOf(LinkNotFoundException.class);

        verify(outboxService, never()).recordEvent(any());
    }

    @Test
    void throwsLinkNotFoundExceptionAndSkipsOutboxWhenLinkOutsideScheduleWindow() {
        Instant futureStart = Instant.now().plus(2, ChronoUnit.HOURS);
        ProfileLink futureLink = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("Scheduled"),
                Optional.empty(),
                LinkUrl.of("https://mysite.com"),
                Optional.empty(),
                0,
                true,
                Optional.of(futureStart),
                Optional.empty());

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(futureLink));

        assertThatThrownBy(() -> useCase.execute(linkIdRaw))
                .isInstanceOf(LinkNotFoundException.class);

        verify(outboxService, never()).recordEvent(any());
    }

    @Test
    void resolvesSocialLinkFromActiveSocialGroupAndRecordsSocialTargetType() throws Exception {
        UUID socialId = UUID.randomUUID();
        String socialUrl = "https://github.com/valeria";
        String configJson = socialLinksCodec.serialize(
                List.of(SocialLink.of(socialId, "github", socialUrl)));
        LeafContentBlock socialBlock = new LeafContentBlock(
                BlockId.newId(),
                profileId,
                Optional.empty(),
                BlockType.SOCIALS_GROUP,
                0,
                true,
                configJson);

        when(linkRepository.findById(new LinkId(socialId))).thenReturn(Optional.empty());
        when(contentBlockRepository.findActiveByType(BlockType.SOCIALS_GROUP))
                .thenReturn(List.of(socialBlock));
        when(profileRepository.findById(profileId))
                .thenReturn(Optional.of(profileWithStatus(ProfileStatus.ACTIVE)));

        String targetUrl = useCase.execute(socialId);

        assertThat(targetUrl).isEqualTo(socialUrl);
        ArgumentCaptor<OutboxRecord> recordCaptor = ArgumentCaptor.forClass(OutboxRecord.class);
        verify(outboxService).recordEvent(recordCaptor.capture());

        OutboxRecord recorded = recordCaptor.getValue();
        assertThat(recorded.aggregateType()).isEqualTo("SOCIAL");
        assertThat(recorded.aggregateId()).isEqualTo(socialId.toString());
        assertThat(recorded.eventType()).isEqualTo("analytics.link.clicked");
        JsonNode json = OBJECT_MAPPER.readTree(recorded.payloadJson());
        assertThat(json.get("linkId").asText()).isEqualTo(socialId.toString());
        assertThat(json.get("targetType").asText()).isEqualTo("SOCIAL");
    }
}
