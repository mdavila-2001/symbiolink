package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateLinkSourceUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListAdminLinkSourcesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateLinkSourceUseCase;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateLinkSourceRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.LinkSourceResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateLinkSourceRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/link-sources")
public class AdminLinkSourceController {

    private final ListAdminLinkSourcesUseCase listUseCase;
    private final CreateLinkSourceUseCase createUseCase;
    private final UpdateLinkSourceUseCase updateUseCase;

    public AdminLinkSourceController(
            ListAdminLinkSourcesUseCase listUseCase,
            CreateLinkSourceUseCase createUseCase,
            UpdateLinkSourceUseCase updateUseCase) {
        this.listUseCase = listUseCase;
        this.createUseCase = createUseCase;
        this.updateUseCase = updateUseCase;
    }

    @GetMapping
    public ResponseEntity<List<LinkSourceResponse>> listAll() {
        List<LinkSourceResponse> items = listUseCase.execute().stream()
                .map(LinkSourceResponse::fromView)
                .toList();
        return ResponseEntity.ok(items);
    }

    @PostMapping
    public ResponseEntity<LinkSourceResponse> create(@Valid @RequestBody CreateLinkSourceRequest request) {
        LinkSourceView created = createUseCase.execute(new CreateLinkSourceCommand(
                request.code(),
                request.name(),
                request.category(),
                request.iconKey(),
                request.optionalIconUrl(),
                request.baseUrl(),
                request.urlPlaceholder(),
                request.optionalBrandColor(),
                request.resolvedSortOrder()));
        URI location = URI.create("/api/v1/admin/link-sources/" + created.id());
        return ResponseEntity.created(location).body(LinkSourceResponse.fromView(created));
    }

    @PatchMapping("/{sourceId}")
    public ResponseEntity<LinkSourceResponse> update(
            @PathVariable("sourceId") String rawSourceId,
            @RequestBody UpdateLinkSourceRequest request) {
        UUID id = UuidPathParser.parseOrDeny(rawSourceId);
        LinkSourceView updated = updateUseCase.execute(new UpdateLinkSourceCommand(
                id,
                request.optionalName(),
                request.optionalCategory(),
                request.optionalIconKey(),
                request.optionalIconUrl(),
                request.optionalBaseUrl(),
                request.optionalUrlPlaceholder(),
                request.optionalBrandColor(),
                request.optionalActive(),
                request.optionalSortOrder()));
        return ResponseEntity.ok(LinkSourceResponse.fromView(updated));
    }
}
