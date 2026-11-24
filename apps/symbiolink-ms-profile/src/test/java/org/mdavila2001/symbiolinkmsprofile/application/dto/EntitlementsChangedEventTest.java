package org.mdavila2001.symbiolinkmsprofile.application.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class EntitlementsChangedEventTest {

    @ParameterizedTest
    @CsvSource({"BASICO,0", "PRO,1", "ULTRA,5", "ENTERPRISE,5", "pro,1", "UNKNOWN,0"})
    void aMissingCustomTemplateQuotaFallsBackToTheTierDefaultInsteadOfWipingDesigns(String tier, int expected) {
        EntitlementsChangedEvent legacyEvent = new EntitlementsChangedEvent(UUID.randomUUID(), tier, 10, -1);

        assertThat(legacyEvent.resolvedMaxCustomTemplates()).isEqualTo(expected);
    }
}
