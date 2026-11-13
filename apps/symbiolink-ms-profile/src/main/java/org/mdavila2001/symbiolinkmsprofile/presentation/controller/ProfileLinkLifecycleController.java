package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.DeleteLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ReorderLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ToggleLinkActivationUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ReorderLinksRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profiles/{profileId}/links")
public class ProfileLinkLifecycleController {

    private final DeleteLinkUseCase deleteLinkUseCase;
    private final ToggleLinkActivationUseCase toggleLinkActivationUseCase;
    private final ReorderLinksUseCase reorderLinksUseCase;

    public ProfileLinkLifecycleController(
            DeleteLinkUseCase deleteLinkUseCase,
            ToggleLinkActivationUseCase toggleLinkActivationUseCase,
            ReorderLinksUseCase reorderLinksUseCase) {
        this.deleteLinkUseCase = deleteLinkUseCase;
        this.toggleLinkActivationUseCase = toggleLinkActivationUseCase;
        this.reorderLinksUseCase = reorderLinksUseCase;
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
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        reorderLinksUseCase.execute(new ReorderLinksCommand(principal.accountId(), profileId, request.linkIds()));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{linkId}")
    public ResponseEntity<Void> deleteLink(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("linkId") String rawLinkId) {
        deleteLinkUseCase.execute(
                principal.accountId(),
                UuidPathParser.parseOrDeny(rawProfileId),
                UuidPathParser.parseOrDeny(rawLinkId));
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Void> handleActivate(
            AuthenticatedAccount principal,
            String rawProfileId,
            String rawLinkId) {
        toggleLinkActivationUseCase.activate(
                principal.accountId(),
                UuidPathParser.parseOrDeny(rawProfileId),
                UuidPathParser.parseOrDeny(rawLinkId));
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Void> handleDeactivate(
            AuthenticatedAccount principal,
            String rawProfileId,
            String rawLinkId) {
        toggleLinkActivationUseCase.deactivate(
                principal.accountId(),
                UuidPathParser.parseOrDeny(rawProfileId),
                UuidPathParser.parseOrDeny(rawLinkId));
        return ResponseEntity.noContent().build();
    }
}
