package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;

public record LinkView(
        UUID id,
        UUID profileId,
        String title,
        String subtitle,
        String url,
        String targetUrl,
        int sortOrder,
        int position,
        boolean active,
        boolean isActive,
        int clicksCount,
        Instant scheduleStart,
        Instant scheduleEnd,
        String sourceCode,
        String iconKey,
        String iconUrl) {

    public LinkView(
            UUID id,
            UUID profileId,
            String title,
            String subtitle,
            String url,
            String targetUrl,
            int sortOrder,
            int position,
            boolean active,
            boolean isActive,
            int clicksCount,
            Instant scheduleStart,
            Instant scheduleEnd) {
        this(
                id,
                profileId,
                title,
                subtitle,
                url,
                targetUrl,
                sortOrder,
                position,
                active,
                isActive,
                clicksCount,
                scheduleStart,
                scheduleEnd,
                null,
                null,
                null);
    }

    public static LinkView fromDomain(ProfileLink link) {
        String sub = link.subtitle().orElse(null);
        String u = link.url().value();
        return new LinkView(
                link.id().value(),
                link.profileId().value(),
                link.title().value(),
                sub,
                u,
                u,
                link.sortOrder(),
                link.sortOrder(),
                link.isActive(),
                link.isActive(),
                0,
                link.scheduleStart().orElse(null),
                link.scheduleEnd().orElse(null),
                link.sourceCode().orElse(null),
                link.iconKey().orElse(null),
                link.iconUrl().orElse(null));
    }
}
