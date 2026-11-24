package org.mdavila2001.symbiolinkmsidentity.application.dto;

import java.time.Duration;

/** How long each credential lives; built from configuration, so the application layer never reads properties. */
public record TokenLifetimes(Duration access, Duration refresh) {
}
