package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.DeleteLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ReorderLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ToggleLinkActivationUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateLinkRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ReorderLinksRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateLinkRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profiles/{profileId}/links")
public class ProfileLinkController {

    private final CreateLinkUseCase createLinkUseCase;
    private final UpdateLinkUseCase updateLinkUseCase;
    private final ToggleLinkActivationUseCase toggleLinkActivationUseCase;
    private final ReorderLinksUseCase reorderLinksUseCase;
    private final DeleteLinkUseCase deleteLinkUseCase;
    private final ListLinksUseCase listLinksUseCase;

    public ProfileLinkController(
            CreateLinkUseCase createLinkUseCase,
            UpdateLinkUseCase updateLinkUseCase,
            ToggleLinkActivationUseCase toggleLinkActivationUseCase,
            ReorderLinksUseCase reorderLinksUseCase,
            DeleteLinkUseCase deleteLinkUseCase,
            ListLinksUseCase listLinksUseCase) {
        this.createLinkUseCase = createLinkUseCase;
        this.updateLinkUseCase = updateLinkUseCase;
        this.toggleLinkActivationUseCase = toggleLinkActivationUseCase;
        this.reorderLinksUseCase = reorderLinksUseCase;
        this.deleteLinkUseCase = deleteLinkUseCase;
        this.listLinksUseCase = listLinksUseCase;
    }

    @GetMapping
    public ResponseEntity<List<LinkView>> listLinks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId) {
        UUID profileId = parseUuid(rawProfileId);
        List<LinkView> links = listLinksUseCase.execute(principal.accountId(), profileId);
        return ResponseEntity.ok(links);
    }

    @PostMapping
    public ResponseEntity<LinkView> createLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @Valid @RequestBody CreateLinkRequest request) {
        UUID profileId = parseUuid(rawProfileId);
        CreateLinkCommand cmd = new CreateLinkCommand(
                principal.accountId(),
                profileId,
                request.title(),
                request.subtitle(),
                request.resolvedUrl());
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
        UUID profileId = parseUuid(rawProfileId);
        UUID linkId = parseUuid(rawLinkId);
        UpdateLinkCommand cmd = new UpdateLinkCommand(
                principal.accountId(),
                profileId,
                linkId,
                request.title(),
                request.subtitle(),
                request.targetUrl());
        LinkView view = updateLinkUseCase.execute(cmd);
        return ResponseEntity.ok(view);
    }

    @PatchMapping("/{linkId}/activate")
    public ResponseEntity<Void> patchActivate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        return handleActivate(principal, rawProfileId, rawLinkId);
    }

    @PostMapping("/{linkId}/activate")
    public ResponseEntity<Void> postActivate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        return handleActivate(principal, rawProfileId, rawLinkId);
    }

    @PatchMapping("/{linkId}/deactivate")
    public ResponseEntity<Void> patchDeactivate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        return handleDeactivate(principal, rawProfileId, rawLinkId);
    }

    @PostMapping("/{linkId}/deactivate")
    public ResponseEntity<Void> postDeactivate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        return handleDeactivate(principal, rawProfileId, rawLinkId);
    }

    @PutMapping("/reorder")
    public ResponseEntity<Void> reorder(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @Valid @RequestBody ReorderLinksRequest request) {
        UUID profileId = parseUuid(rawProfileId);
        reorderLinksUseCase.execute(new ReorderLinksCommand(principal.accountId(), profileId, request.linkIds()));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{linkId}")
    public ResponseEntity<Void> deleteLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        UUID profileId = parseUuid(rawProfileId);
        UUID linkId = parseUuid(rawLinkId);
        deleteLinkUseCase.execute(principal.accountId(), profileId, linkId);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Void> handleActivate(AuthenticatedAccount principal, String rawProfileId, String rawLinkId) {
        toggleLinkActivationUseCase.activate(principal.accountId(), parseUuid(rawProfileId), parseUuid(rawLinkId));
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Void> handleDeactivate(AuthenticatedAccount principal, String rawProfileId, String rawLinkId) {
        toggleLinkActivationUseCase.deactivate(principal.accountId(), parseUuid(rawProfileId), parseUuid(rawLinkId));
        return ResponseEntity.noContent().build();
    }

    private UUID parseUuid(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException ex) {
            throw new ProfileAccessDeniedException();
        }
    }
}
