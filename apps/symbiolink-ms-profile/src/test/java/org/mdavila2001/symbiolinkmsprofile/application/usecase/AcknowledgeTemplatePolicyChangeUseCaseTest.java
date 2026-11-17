package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;

class AcknowledgeTemplatePolicyChangeUseCaseTest {

    private ProcessedEventRepository processedEventRepository;
    private AcknowledgeTemplatePolicyChangeUseCase useCase;

    @BeforeEach
    void setUp() {
        processedEventRepository = mock(ProcessedEventRepository.class);
        useCase = new AcknowledgeTemplatePolicyChangeUseCase(processedEventRepository);
    }

    @Test
    void recordsTemplatePolicyChangeOnceAndSkipsDuplicateEvent() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false).thenReturn(true);

        boolean first = useCase.execute(eventId, "editorial");
        boolean second = useCase.execute(eventId, "editorial");

        assertThat(first).isTrue();
        assertThat(second).isFalse();
        verify(processedEventRepository).markProcessed(eventId, AcknowledgeTemplatePolicyChangeUseCase.EVENT_TYPE);
    }

    @Test
    void rejectsBlankTemplateId() {
        UUID eventId = UUID.randomUUID();

        assertThatThrownBy(() -> useCase.execute(eventId, "  "))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("templateId");
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }
}
