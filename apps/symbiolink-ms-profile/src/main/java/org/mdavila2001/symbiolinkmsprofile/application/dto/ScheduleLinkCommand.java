package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public record ScheduleLinkCommand(
        UUID accountId,
        UUID profileId,
        UUID linkId,
        Optional<Instant> scheduleStart,
        Optional<Instant> scheduleEnd) {
}
