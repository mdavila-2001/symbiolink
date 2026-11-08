package org.mdavila2001.symbiolinkmsprofile.domain.model;

public record DisplayName(String value) {

    public static final String DEFAULT_VALUE = "Nuevo Perfil";
    public static final int MAX_LENGTH = 128;

    public DisplayName {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("DisplayName must not be blank");
        }
        value = value.trim();
        if (value.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("DisplayName must not exceed 128 characters");
        }
    }

    public static DisplayName defaultName() {
        return new DisplayName(DEFAULT_VALUE);
    }

    public static DisplayName ofOptional(String raw) {
        if (raw == null || raw.isBlank()) {
            return defaultName();
        }
        return new DisplayName(raw);
    }
}
