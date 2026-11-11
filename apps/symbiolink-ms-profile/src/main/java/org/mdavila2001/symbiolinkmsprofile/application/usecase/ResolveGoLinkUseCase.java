package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileDomainException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolveGoLinkUseCase {

    private final LinkRepository linkRepository;
    private final ProfileOutboxService outboxService;

    public ResolveGoLinkUseCase(LinkRepository linkRepository, ProfileOutboxService outboxService) {
        this.linkRepository = linkRepository;
        this.outboxService = outboxService;
    }

    @Transactional
    public String execute(UUID linkIdRaw) {
        LinkId linkId = new LinkId(linkIdRaw);
        ProfileLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new LinkNotFoundException(linkIdRaw));

        if (!link.isActive()) {
            throw new LinkNotFoundException(linkIdRaw);
        }

        String payload = String.format(
                "{\"linkId\":\"%s\",\"profileId\":\"%s\",\"targetUrl\":\"%s\",\"timestamp\":\"%s\"}",
                link.id().value(),
                link.profileId().value(),
                link.url().value(),
                java.time.Instant.now().toString());

        outboxService.recordEvent("LINK", link.id().value().toString(), "analytics.link.clicked", payload);

        return link.url().value();
    }

    public static class LinkNotFoundException extends ProfileDomainException {
        public LinkNotFoundException(UUID linkId) {
            super("Enlace " + linkId + " no encontrado o inactivo");
        }
    }
}
