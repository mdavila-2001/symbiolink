package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.time.Instant;
import java.util.Locale;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;

public final class CustomTemplate {

    public static final int MIN_NAME_LENGTH = 2;
    public static final int MAX_NAME_LENGTH = 80;
    public static final String DEFAULT_BASE_TEMPLATE = Profile.DEFAULT_THEME_ID;

    private final CustomTemplateId id;
    private final AccountId accountId;
    private String name;
    private String baseTemplateId;
    private String tokensJson;
    private boolean active;
    private final Instant createdAt;
    private Instant updatedAt;

    private CustomTemplate(
            CustomTemplateId id,
            AccountId accountId,
            String name,
            String baseTemplateId,
            String tokensJson,
            boolean active,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.accountId = Objects.requireNonNull(accountId, "accountId must not be null");
        this.name = validateName(name);
        this.baseTemplateId = normalizeBaseTemplateId(baseTemplateId);
        this.tokensJson = validateTokensJson(tokensJson);
        this.active = active;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
    }

    public static CustomTemplate create(
            AccountId accountId,
            String name,
            String baseTemplateId,
            String tokensJson,
            Instant now) {
        return new CustomTemplate(
                CustomTemplateId.newId(), accountId, name, baseTemplateId, tokensJson, true, now, now);
    }

    public static CustomTemplate restore(
            CustomTemplateId id,
            AccountId accountId,
            String name,
            String baseTemplateId,
            String tokensJson,
            boolean active,
            Instant createdAt,
            Instant updatedAt) {
        return new CustomTemplate(
                id, accountId, name, baseTemplateId, tokensJson, active, createdAt, updatedAt);
    }

    public void update(String nextName, String nextBaseTemplateId, String nextTokensJson, Instant now) {
        this.name = validateName(nextName);
        this.baseTemplateId = normalizeBaseTemplateId(nextBaseTemplateId);
        this.tokensJson = validateTokensJson(nextTokensJson);
        this.updatedAt = Objects.requireNonNull(now, "now must not be null");
    }

    public void deactivate(Instant now) {
        this.active = false;
        this.updatedAt = Objects.requireNonNull(now, "now must not be null");
    }

    public void activate(Instant now) {
        this.active = true;
        this.updatedAt = Objects.requireNonNull(now, "now must not be null");
    }

    private static String validateName(String rawName) {
        String trimmed = rawName == null ? "" : rawName.trim();
        if (trimmed.length() < MIN_NAME_LENGTH || trimmed.length() > MAX_NAME_LENGTH) {
            throw new InvalidCustomTemplateException(
                    "Custom template name must be between 2 and 80 characters.");
        }
        return trimmed;
    }

    private static String normalizeBaseTemplateId(String rawBaseTemplateId) {
        if (rawBaseTemplateId == null || rawBaseTemplateId.isBlank()) {
            return DEFAULT_BASE_TEMPLATE;
        }
        return rawBaseTemplateId.trim().toLowerCase(Locale.ROOT);
    }

    private static String validateTokensJson(String rawTokensJson) {
        if (rawTokensJson == null || rawTokensJson.isBlank()) {
            throw new InvalidCustomTemplateException("Custom template tokens must not be empty.");
        }
        return rawTokensJson.trim();
    }

    public CustomTemplateId id() {
        return id;
    }

    public AccountId accountId() {
        return accountId;
    }

    public String name() {
        return name;
    }

    public String baseTemplateId() {
        return baseTemplateId;
    }

    public String tokensJson() {
        return tokensJson;
    }

    public boolean isActive() {
        return active;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
