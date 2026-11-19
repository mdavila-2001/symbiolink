package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;

class ResetDeactivatedTemplateUseCaseTest {

    private ProfileRepository profileRepository;
    private ProcessedEventRepository processedEventRepository;
    private TemplatePolicyRepository templatePolicyRepository;
    private ResetDeactivatedTemplateUseCase useCase;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        processedEventRepository = mock(ProcessedEventRepository.class);
        templatePolicyRepository = mock(TemplatePolicyRepository.class);
        useCase = new ResetDeactivatedTemplateUseCase(
                profileRepository, processedEventRepository, templatePolicyRepository);
    }

    @Test
    void reassignsActiveAndInactiveAffectedProfilesToEventFallbackAndMarksProcessed() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.reassignActiveTheme("neon-cyberpunk", "dark")).thenReturn(10);
        when(profileRepository.reassignInactiveTheme("neon-cyberpunk", "dark")).thenReturn(4);

        int updated = useCase.execute(eventId, "neon-cyberpunk", "dark");

        assertThat(updated).isEqualTo(14);
        verify(templatePolicyRepository).markDeactivated("neon-cyberpunk");
        verify(profileRepository).reassignActiveTheme("neon-cyberpunk", "dark");
        verify(profileRepository).reassignInactiveTheme("neon-cyberpunk", "dark");
        verify(processedEventRepository).markProcessed(eventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
    }

    @Test
    void defaultsFallbackToMinimalWhenFallbackIsBlankOrMatchesDeactivatedTemplate() {
        UUID blankEventId = UUID.randomUUID();
        UUID sameEventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(blankEventId)).thenReturn(false);
        when(processedEventRepository.existsByEventId(sameEventId)).thenReturn(false);
        when(profileRepository.reassignActiveTheme("retro-wave", Profile.DEFAULT_THEME_ID)).thenReturn(2);
        when(profileRepository.reassignInactiveTheme("retro-wave", Profile.DEFAULT_THEME_ID)).thenReturn(1);

        int blankUpdated = useCase.execute(blankEventId, "retro-wave", "   ");
        int sameUpdated = useCase.execute(sameEventId, "retro-wave", "retro-wave");

        assertThat(blankUpdated).isEqualTo(3);
        assertThat(sameUpdated).isEqualTo(3);
        verify(profileRepository, times(2)).reassignActiveTheme("retro-wave", Profile.DEFAULT_THEME_ID);
        verify(profileRepository, times(2)).reassignInactiveTheme("retro-wave", Profile.DEFAULT_THEME_ID);
        verify(processedEventRepository).markProcessed(blankEventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
        verify(processedEventRepository).markProcessed(sameEventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
    }

    @Test
    void rejectsDeactivatingMinimalDefaultThemeWithoutTouchingRepository() {
        UUID eventId = UUID.randomUUID();

        assertThatThrownBy(() -> useCase.execute(eventId, "minimal", "dark"))
                .isInstanceOf(IllegalArgumentException.class);

        verify(profileRepository, never()).reassignActiveTheme(any(), any());
        verify(profileRepository, never()).reassignInactiveTheme(any(), any());
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void marksEventProcessedEvenWhenNoProfilesAreAffected() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.reassignActiveTheme("unused-theme", "minimal")).thenReturn(0);
        when(profileRepository.reassignInactiveTheme("unused-theme", "minimal")).thenReturn(0);

        int updated = useCase.execute(eventId, "unused-theme", "minimal");

        assertThat(updated).isZero();
        verify(processedEventRepository).markProcessed(eventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
    }

    @Test
    void skipsReassignmentWhenEventAlreadyProcessed() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(true);

        int updated = useCase.execute(eventId, "neon-cyberpunk", "minimal");

        assertThat(updated).isZero();
        verify(profileRepository, never()).reassignActiveTheme(any(), any());
        verify(profileRepository, never()).reassignInactiveTheme(any(), any());
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void rejectsBlankTemplateIdWithoutTouchingRepository() {
        UUID eventId = UUID.randomUUID();

        assertThatThrownBy(() -> useCase.execute(eventId, "  ", "minimal"))
                .isInstanceOf(IllegalArgumentException.class);

        TemplateDeactivatedEvent missingTemplate = new TemplateDeactivatedEvent(
                eventId, "template.deactivated", "neon", null, new TemplateDeactivatedEvent.Payload(" ", "minimal"));
        assertThat(missingTemplate.hasRequiredFields()).isFalse();
        verify(profileRepository, never()).reassignActiveTheme(any(), any());
        verify(profileRepository, never()).reassignInactiveTheme(any(), any());
        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void doesNotMarkEventProcessedWhenReassignmentFails() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(profileRepository.reassignActiveTheme("neon-cyberpunk", "minimal"))
                .thenThrow(new IllegalStateException("DB failure"));

        assertThatThrownBy(() -> useCase.execute(eventId, "neon-cyberpunk", "minimal"))
                .isInstanceOf(IllegalStateException.class);

        verify(processedEventRepository, never()).markProcessed(any(), any());
    }

    @Test
    void appliesAVersionedDeactivationAndResetsTheAffectedProfiles() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(templatePolicyRepository.markDeactivatedIfNewer("neon", 3L)).thenReturn(true);
        when(profileRepository.reassignActiveTheme("neon", "minimal")).thenReturn(2);
        when(profileRepository.reassignInactiveTheme("neon", "minimal")).thenReturn(1);

        int updated = useCase.execute(eventId, deactivatedEvent(eventId, 3L));

        assertThat(updated).isEqualTo(3);
        verify(templatePolicyRepository).markDeactivatedIfNewer("neon", 3L);
        verify(templatePolicyRepository, never()).markDeactivated(any());
        verify(processedEventRepository).markProcessed(eventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
    }

    @Test
    void ignoresAStaleVersionedDeactivationWithoutTouchingAnyProfile() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        when(templatePolicyRepository.markDeactivatedIfNewer("neon", 2L)).thenReturn(false);

        int updated = useCase.execute(eventId, deactivatedEvent(eventId, 2L));

        assertThat(updated).isZero();
        verify(profileRepository, never()).reassignActiveTheme(any(), any());
        verify(profileRepository, never()).reassignInactiveTheme(any(), any());
        verify(processedEventRepository).markProcessed(eventId, ResetDeactivatedTemplateUseCase.EVENT_TYPE);
    }

    @Test
    void keepsTheLegacyBehaviourWhenTheEventCarriesNoVersion() {
        UUID eventId = UUID.randomUUID();
        when(processedEventRepository.existsByEventId(eventId)).thenReturn(false);
        TemplateDeactivatedEvent legacy = new TemplateDeactivatedEvent(
                eventId, "template.deactivated", "neon", null, new TemplateDeactivatedEvent.Payload("neon", "minimal"));

        useCase.execute(eventId, legacy);

        verify(templatePolicyRepository).markDeactivated("neon");
        verify(templatePolicyRepository, never()).markDeactivatedIfNewer(any(), org.mockito.ArgumentMatchers.anyLong());
        verify(profileRepository).reassignActiveTheme("neon", "minimal");
    }

    private static TemplateDeactivatedEvent deactivatedEvent(UUID eventId, long version) {
        return new TemplateDeactivatedEvent(
                eventId,
                "template.deactivated",
                "neon",
                null,
                new TemplateDeactivatedEvent.Payload("neon", "minimal", null, false, version));
    }
}
