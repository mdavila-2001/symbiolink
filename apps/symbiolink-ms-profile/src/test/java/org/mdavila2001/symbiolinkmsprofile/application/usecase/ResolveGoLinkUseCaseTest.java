package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxRecord;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mockito.ArgumentCaptor;

class ResolveGoLinkUseCaseTest {

    private LinkRepository linkRepository;
    private ProfileOutboxService outboxService;
    private ResolveGoLinkUseCase useCase;

    private UUID linkIdRaw;
    private LinkId linkId;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        linkRepository = mock(LinkRepository.class);
        outboxService = mock(ProfileOutboxService.class);
        useCase = new ResolveGoLinkUseCase(linkRepository, outboxService);

        linkIdRaw = UUID.randomUUID();
        linkId = new LinkId(linkIdRaw);
        profileId = new ProfileId(UUID.randomUUID());
    }

    @Test
    void resolvesActiveLinkRecordsOutboxEventAndReturnsUrl() {
        ProfileLink link = new ProfileLink(
                linkId,
                profileId,
                LinkTitle.of("My Site"),
                Optional.empty(),
                LinkUrl.of("https://mysite.com"),
                Optional.empty(),
                0,
                true);

        when(linkRepository.findById(linkId)).thenReturn(Optional.of(link));

        String targetUrl = useCase.execute(linkIdRaw);

        assertThat(targetUrl).isEqualTo("https://mysite.com");

        ArgumentCaptor<OutboxRecord> recordCaptor = ArgumentCaptor.forClass(OutboxRecord.class);
        verify(outboxService).recordEvent(recordCaptor.capture());

        OutboxRecord recorded = recordCaptor.getValue();
        assertThat(recorded.aggregateType()).isEqualTo("LINK");
        assertThat(recorded.aggregateId()).isEqualTo(linkIdRaw.toString());
        assertThat(recorded.eventType()).isEqualTo("analytics.link.clicked");
        assertThat(recorded.payloadJson()).contains(linkIdRaw.toString());
        assertThat(recorded.payloadJson()).contains(profileId.value().toString());
        assertThat(recorded.payloadJson()).contains("https://mysite.com");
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
}
