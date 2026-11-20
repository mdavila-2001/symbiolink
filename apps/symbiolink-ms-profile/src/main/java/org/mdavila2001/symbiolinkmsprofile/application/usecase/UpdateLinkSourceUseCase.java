package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkSourceNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateLinkSourceUseCase {

    private final LinkSourceRepository linkSourceRepository;

    public UpdateLinkSourceUseCase(LinkSourceRepository linkSourceRepository) {
        this.linkSourceRepository = Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null");
    }

    @Transactional
    public LinkSourceView execute(UpdateLinkSourceCommand command) {
        Objects.requireNonNull(command, "UpdateLinkSourceCommand must not be null");
        LinkSource source = linkSourceRepository.findById(command.id())
                .orElseThrow(() -> new LinkSourceNotFoundException(command.id()));
        source.updateDetails(
                command.name(),
                command.category().map(LinkSourceCategory::fromRaw),
                command.iconKey(),
                command.iconUrl(),
                command.baseUrl(),
                command.urlPlaceholder(),
                command.brandColor(),
                command.active(),
                command.sortOrder(),
                Instant.now());
        return LinkSourceView.fromDomain(linkSourceRepository.save(source));
    }
}
