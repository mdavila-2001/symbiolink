package org.mdavila2001.symbiolinkmsidentity.application.dto;

public record RelaySettings(int batchSize) {

    public RelaySettings {
        if (batchSize < 1) {
            throw new IllegalArgumentException("batchSize must be positive");
        }
    }
}
