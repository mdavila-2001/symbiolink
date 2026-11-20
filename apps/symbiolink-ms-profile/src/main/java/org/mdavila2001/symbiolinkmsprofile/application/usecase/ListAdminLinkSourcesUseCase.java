package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListAdminLinkSourcesUseCase {

    private final LinkSourceRepository linkSourceRepository;

    public ListAdminLinkSourcesUseCase(LinkSourceRepository linkSourceRepository) {
        this.linkSourceRepository = Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null");
    }

    @Transactional(readOnly = true)
    public List<LinkSourceView> execute() {
        return linkSourceRepository.findAllOrdered().stream()
                .map(LinkSourceView::fromDomain)
                .toList();
    }
}
