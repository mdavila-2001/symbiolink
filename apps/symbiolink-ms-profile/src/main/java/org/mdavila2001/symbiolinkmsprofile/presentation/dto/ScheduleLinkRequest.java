package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.time.Instant;
import java.util.Optional;

public record ScheduleLinkRequest(Instant scheduleStart, Instant scheduleEnd) {

    public Optional<Instant> optionalStart() {
        return Optional.ofNullable(scheduleStart);
    }

    public Optional<Instant> optionalEnd() {
        return Optional.ofNullable(scheduleEnd);
    }
}
