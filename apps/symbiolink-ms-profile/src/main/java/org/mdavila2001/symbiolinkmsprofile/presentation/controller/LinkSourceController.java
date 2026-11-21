package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SearchLinkSourcesUseCase;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.LinkSourceResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/link-sources")
public class LinkSourceController {

    private final SearchLinkSourcesUseCase searchLinkSourcesUseCase;

    public LinkSourceController(SearchLinkSourcesUseCase searchLinkSourcesUseCase) {
        this.searchLinkSourcesUseCase = searchLinkSourcesUseCase;
    }

    @GetMapping
    public ResponseEntity<List<LinkSourceResponse>> search(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "category", required = false) String category) {
        List<LinkSourceResponse> results = searchLinkSourcesUseCase.execute(query, category).stream()
                .map(LinkSourceResponse::fromView)
                .toList();
        return ResponseEntity.ok(results);
    }
}
