package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventRecorder;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventSpec;
import org.mdavila2001.symbiolinkmsprofile.application.port.SocialLinksCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolveGoLinkUseCase {

    private static final String TARGET_TYPE_LINK = "LINK";
    private static final String TARGET_TYPE_SOCIAL = "SOCIAL";
    private static final String EVENT_LINK_CLICKED = "analytics.link.clicked";

    private record ResolvedClickTarget(UUID targetId, ProfileId profileId, String url, String targetType) {
    }

    private final LinkRepository linkRepository;
    private final ProfileRepository profileRepository;
    private final OutboxEventRecorder outboxRecorder;
    private final Optional<ContentBlockRepository> contentBlockRepository;
    private final Optional<SocialLinksCodec> socialLinksCodec;

    @Autowired
    public ResolveGoLinkUseCase(
            LinkRepository linkRepository,
            ProfileRepository profileRepository,
            OutboxEventRecorder outboxRecorder,
            ContentBlockRepository contentBlockRepository,
            SocialLinksCodec socialLinksCodec) {
        this.linkRepository = Objects.requireNonNull(linkRepository, "LinkRepository must not be null");
        this.profileRepository = Objects.requireNonNull(profileRepository, "ProfileRepository must not be null");
        this.outboxRecorder = Objects.requireNonNull(outboxRecorder, "OutboxEventRecorder must not be null");
        this.contentBlockRepository = Optional.of(Objects.requireNonNull(
                contentBlockRepository, "ContentBlockRepository must not be null"));
        this.socialLinksCodec = Optional.of(Objects.requireNonNull(
                socialLinksCodec, "SocialLinksCodec must not be null"));
    }

    public ResolveGoLinkUseCase(
            LinkRepository linkRepository,
            ProfileRepository profileRepository,
            OutboxEventRecorder outboxRecorder) {
        this.linkRepository = Objects.requireNonNull(linkRepository, "LinkRepository must not be null");
        this.profileRepository = Objects.requireNonNull(profileRepository, "ProfileRepository must not be null");
        this.outboxRecorder = Objects.requireNonNull(outboxRecorder, "OutboxEventRecorder must not be null");
        this.contentBlockRepository = Optional.empty();
        this.socialLinksCodec = Optional.empty();
    }

    @Transactional
    public String execute(UUID linkIdRaw) {
        ResolvedClickTarget resolved = resolveStandardLink(linkIdRaw)
                .or(() -> resolveSocialLink(linkIdRaw))
                .orElseThrow(() -> new LinkNotFoundException(linkIdRaw));

        Profile profile = profileRepository.findById(resolved.profileId())
                .orElseThrow(() -> new LinkNotFoundException(linkIdRaw));
        if (profile.status() != ProfileStatus.ACTIVE) {
            throw new LinkNotFoundException(linkIdRaw);
        }

        recordClickEvent(resolved);
        return resolved.url();
    }

    private Optional<ResolvedClickTarget> resolveStandardLink(UUID linkIdRaw) {
        Optional<ProfileLink> found = linkRepository.findById(new LinkId(linkIdRaw));
        if (found.isEmpty()) {
            return Optional.empty();
        }
        ProfileLink link = found.orElseThrow();
        if (!link.isVisibleAt(Instant.now())) {
            throw new LinkNotFoundException(linkIdRaw);
        }
        return Optional.of(new ResolvedClickTarget(
                link.id().value(),
                link.profileId(),
                link.url().value(),
                TARGET_TYPE_LINK));
    }

    private Optional<ResolvedClickTarget> resolveSocialLink(UUID socialIdRaw) {
        if (contentBlockRepository.isEmpty() || socialLinksCodec.isEmpty()) {
            return Optional.empty();
        }
        ContentBlockRepository blockRepo = contentBlockRepository.orElseThrow();
        SocialLinksCodec codec = socialLinksCodec.orElseThrow();
        for (ContentBlock block : blockRepo.findSocialGroupsContaining(socialIdRaw)) {
            if (!block.isActive()) {
                continue;
            }
            for (SocialLink social : codec.deserialize(block.configuration())) {
                if (social.id().equals(socialIdRaw)) {
                    return Optional.of(new ResolvedClickTarget(
                            social.id(),
                            block.profileId(),
                            social.url(),
                            TARGET_TYPE_SOCIAL));
                }
            }
        }
        return Optional.empty();
    }

    private void recordClickEvent(ResolvedClickTarget resolved) {
        String idText = resolved.targetId().toString();
        Map<String, String> payload = Map.of(
                "linkId", idText,
                "profileId", resolved.profileId().value().toString(),
                "targetUrl", resolved.url(),
                "targetType", resolved.targetType(),
                "timestamp", Instant.now().toString());
        outboxRecorder.record(new OutboxEventSpec(
                resolved.targetType(),
                idText,
                EVENT_LINK_CLICKED,
                payload));
    }
}
