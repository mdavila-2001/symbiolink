package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;

class SyncTemplatePolicyUseCaseTest {

    private ProcessedEventRepository processedEventRepository;
    private TemplatePolicyRepository templatePolicyRepository;
    private SyncTemplatePolicyUseCase useCase;

    @BeforeEach
    void setUp() {
        processedEventRepository = mock(ProcessedEventRepository.class);
        templatePolicyRepository = mock(TemplatePolicyRepository.class);
        useCase = new SyncTemplatePolicyUseCase(processedEventRepository, templatePolicyRepository);
    }

    @Test
    void upsertsPolicyAndMarksEventProcessedWhenPayloadComplete() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        TemplateDeactivatedEvent event = new TemplateDeactivatedEvent(
                eventId,
                SyncTemplatePolicyUseCase.EVENT_TYPE,
                "neon-pro",
                Instant.now(),
                new TemplateDeactivatedEvent.Payload("neon-pro", null, true, true, 3L));

        boolean recorded = useCase.execute(eventId, event);

        assertThat(recorded).isTrue();
        verify(templatePolicyRepository).upsertIfNewerVersion(
                new TemplatePolicy("neon-pro", true, true, 3L));
        verify(processedEventRepository).markProcessed(eventId, SyncTemplatePolicyUseCase.EVENT_TYPE);
    }

    @Test
    void skipsDuplicateProcessedEvent() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(true);
        TemplateDeactivatedEvent event = new TemplateDeactivatedEvent(
                eventId,
                SyncTemplatePolicyUseCase.EVENT_TYPE,
                "creator",
                Instant.now(),
                new TemplateDeactivatedEvent.Payload("creator", null, false, true, 4L));

        boolean recorded = useCase.execute(eventId, event);

        assertThat(recorded).isFalse();
        verify(templatePolicyRepository, never()).upsertIfNewerVersion(org.mockito.ArgumentMatchers.any());
        verify(processedEventRepository, never()).markProcessed(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void marksProcessedWithoutMutatingPoliciesWhenLegacyMinimalPayloadArrives() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        TemplateDeactivatedEvent event = new TemplateDeactivatedEvent(
                eventId,
                SyncTemplatePolicyUseCase.EVENT_TYPE,
                "creator",
                Instant.now(),
                new TemplateDeactivatedEvent.Payload("creator", "minimal"));

        boolean recorded = useCase.execute(eventId, event);

        assertThat(recorded).isTrue();
        verify(templatePolicyRepository, never()).upsertIfNewerVersion(org.mockito.ArgumentMatchers.any());
        verify(processedEventRepository).markProcessed(eventId, SyncTemplatePolicyUseCase.EVENT_TYPE);
    }
}
