package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.DuplicateLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateLinkSourceUseCase {

    private final LinkSourceRepository linkSourceRepository;

    public CreateLinkSourceUseCase(LinkSourceRepository linkSourceRepository) {
        this.linkSourceRepository = Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null");
    }

    @Transactional
    public LinkSourceView execute(CreateLinkSourceCommand command) {
        Objects.requireNonNull(command, "CreateLinkSourceCommand must not be null");
        LinkSourceCode code = LinkSourceCode.of(command.code());
        if (linkSourceRepository.findByCode(code).isPresent()) {
            throw new DuplicateLinkSourceException(code.value());
        }
        LinkSourceCategory category = LinkSourceCategory.fromRaw(command.category());
        LinkSource source = LinkSource.create(
                code,
                command.name(),
                category,
                command.iconKey(),
                command.iconUrl(),
                command.baseUrl(),
                command.urlPlaceholder(),
                command.brandColor(),
                command.sortOrder(),
                Instant.now());
        return LinkSourceView.fromDomain(linkSourceRepository.save(source));
    }
}
