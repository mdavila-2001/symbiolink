package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SearchLinkSourcesUseCase {

    private final LinkSourceRepository linkSourceRepository;

    public SearchLinkSourcesUseCase(LinkSourceRepository linkSourceRepository) {
        this.linkSourceRepository = Objects.requireNonNull(
                linkSourceRepository, "linkSourceRepository must not be null");
    }

    @Transactional(readOnly = true)
    public List<LinkSourceView> execute(String rawQuery, String rawCategory) {
        LinkSourceCategory category = parseOptionalCategory(rawCategory);
        return linkSourceRepository.searchActive(rawQuery, category).stream()
                .map(LinkSourceView::fromDomain)
                .toList();
    }

    private static LinkSourceCategory parseOptionalCategory(String rawCategory) {
        if (rawCategory == null || rawCategory.isBlank()) {
            return null;
        }
        return LinkSourceCategory.fromRaw(rawCategory);
    }
}
