package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventRecorder;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventSpec;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolveGoLinkUseCase {

    private static final String AGGREGATE_TYPE_LINK = "LINK";
    private static final String EVENT_LINK_CLICKED = "analytics.link.clicked";

    private final LinkRepository linkRepository;
    private final ProfileRepository profileRepository;
    private final OutboxEventRecorder outboxRecorder;

    public ResolveGoLinkUseCase(
            LinkRepository linkRepository,
            ProfileRepository profileRepository,
            OutboxEventRecorder outboxRecorder) {
        this.linkRepository = Objects.requireNonNull(linkRepository, "LinkRepository must not be null");
        this.profileRepository = Objects.requireNonNull(profileRepository, "ProfileRepository must not be null");
        this.outboxRecorder = Objects.requireNonNull(outboxRecorder, "OutboxEventRecorder must not be null");
    }

    @Transactional
    public String execute(UUID linkIdRaw) {
        LinkId linkId = new LinkId(linkIdRaw);
        ProfileLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new LinkNotFoundException(linkIdRaw));

        if (!link.isVisibleAt(Instant.now())) {
            throw new LinkNotFoundException(linkIdRaw);
        }

        Profile profile = profileRepository.findById(link.profileId())
                .orElseThrow(() -> new LinkNotFoundException(linkIdRaw));
        if (profile.status() != ProfileStatus.ACTIVE) {
            throw new LinkNotFoundException(linkIdRaw);
        }

        Map<String, String> payload = Map.of(
                "linkId", link.id().value().toString(),
                "profileId", link.profileId().value().toString(),
                "targetUrl", link.url().value(),
                "timestamp", Instant.now().toString());
        outboxRecorder.record(new OutboxEventSpec(
                AGGREGATE_TYPE_LINK,
                link.id().value().toString(),
                EVENT_LINK_CLICKED,
                payload));

        return link.url().value();
    }
}
