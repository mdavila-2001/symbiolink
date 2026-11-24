package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ScheduleLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ScheduleLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateLinkRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ScheduleLinkRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateLinkRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profiles/{profileId}/links")
public class ProfileLinkController {

    private final ListLinksUseCase listLinksUseCase;
    private final CreateLinkUseCase createLinkUseCase;
    private final UpdateLinkUseCase updateLinkUseCase;
    private final ScheduleLinkUseCase scheduleLinkUseCase;

    public ProfileLinkController(
            ListLinksUseCase listLinksUseCase,
            CreateLinkUseCase createLinkUseCase,
            UpdateLinkUseCase updateLinkUseCase,
            ScheduleLinkUseCase scheduleLinkUseCase) {
        this.listLinksUseCase = listLinksUseCase;
        this.createLinkUseCase = createLinkUseCase;
        this.updateLinkUseCase = updateLinkUseCase;
        this.scheduleLinkUseCase = scheduleLinkUseCase;
    }

    @GetMapping
    public ResponseEntity<List<LinkView>> listLinks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        return ResponseEntity.ok(listLinksUseCase.execute(principal.accountId(), profileId));
    }

    @PostMapping
    public ResponseEntity<LinkView> createLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @Valid @RequestBody CreateLinkRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        CreateLinkCommand cmd = new CreateLinkCommand(
                principal.accountId(),
                profileId,
                request.title(),
                request.subtitle(),
                request.resolvedUrl(),
                request.sourceCode(),
                request.iconKey());
        LinkView view = createLinkUseCase.execute(cmd);
        URI location = URI.create("/api/v1/profiles/" + profileId + "/links/" + view.id());
        return ResponseEntity.created(location).body(view);
    }

    @PatchMapping("/{linkId}")
    public ResponseEntity<LinkView> updateLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId,
            @RequestBody UpdateLinkRequest request) {
        UpdateLinkCommand cmd = new UpdateLinkCommand(
                principal.accountId(),
                UuidPathParser.parseOrDeny(rawProfileId),
                UuidPathParser.parseOrDeny(rawLinkId),
                request.title(),
                request.subtitle(),
                request.targetUrl(),
                request.sourceCode(),
                request.iconKey());
        return ResponseEntity.ok(updateLinkUseCase.execute(cmd));
    }

    @PatchMapping("/{linkId}/schedule")
    public ResponseEntity<LinkView> scheduleLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId,
            @RequestBody ScheduleLinkRequest request) {
        ScheduleLinkCommand cmd = new ScheduleLinkCommand(
                principal.accountId(),
                UuidPathParser.parseOrDeny(rawProfileId),
                UuidPathParser.parseOrDeny(rawLinkId),
                request.optionalStart(),
                request.optionalEnd());
        return ResponseEntity.ok(scheduleLinkUseCase.execute(cmd));
    }
}
