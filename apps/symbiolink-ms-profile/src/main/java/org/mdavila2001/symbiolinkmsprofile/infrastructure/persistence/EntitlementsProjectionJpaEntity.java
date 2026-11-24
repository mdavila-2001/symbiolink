package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "entitlements_projections", schema = "profile_core")
public class EntitlementsProjectionJpaEntity {

    @Id
    @Column(name = "account_id", nullable = false, updatable = false)
    private UUID accountId;

    @Column(name = "tier", nullable = false, length = 32)
    private String tier;

    @Column(name = "max_profiles", nullable = false)
    private int maxProfiles;

    @Column(name = "max_active_links", nullable = false)
    private int maxActiveLinks;

    @Column(name = "max_custom_templates", nullable = false)
    private int maxCustomTemplates;

    @Column(name = "premium_templates", nullable = false)
    private boolean premiumTemplates;

    @Column(name = "remove_branding", nullable = false)
    private boolean removeBranding;

    @Column(name = "scheduled_links", nullable = false)
    private boolean scheduledLinks;

    @Column(name = "advanced_analytics", nullable = false)
    private boolean advancedAnalytics;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public EntitlementsProjectionJpaEntity() {
        // Required by JPA specification
    }

    public UUID getAccountId() {
        return accountId;
    }

    public void setAccountId(UUID accountId) {
        this.accountId = accountId;
    }

    public String getTier() {
        return tier;
    }

    public void setTier(String tier) {
        this.tier = tier;
    }

    public int getMaxProfiles() {
        return maxProfiles;
    }

    public void setMaxProfiles(int maxProfiles) {
        this.maxProfiles = maxProfiles;
    }

    public int getMaxActiveLinks() {
        return maxActiveLinks;
    }

    public void setMaxActiveLinks(int maxActiveLinks) {
        this.maxActiveLinks = maxActiveLinks;
    }

    public int getMaxCustomTemplates() {
        return maxCustomTemplates;
    }

    public void setMaxCustomTemplates(int maxCustomTemplates) {
        this.maxCustomTemplates = maxCustomTemplates;
    }

    public boolean isPremiumTemplates() {
        return premiumTemplates;
    }

    public void setPremiumTemplates(boolean premiumTemplates) {
        this.premiumTemplates = premiumTemplates;
    }

    public boolean isRemoveBranding() {
        return removeBranding;
    }

    public void setRemoveBranding(boolean removeBranding) {
        this.removeBranding = removeBranding;
    }

    public boolean isScheduledLinks() {
        return scheduledLinks;
    }

    public void setScheduledLinks(boolean scheduledLinks) {
        this.scheduledLinks = scheduledLinks;
    }

    public boolean isAdvancedAnalytics() {
        return advancedAnalytics;
    }

    public void setAdvancedAnalytics(boolean advancedAnalytics) {
        this.advancedAnalytics = advancedAnalytics;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
