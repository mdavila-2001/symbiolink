package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CustomTemplateView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ManageCustomTemplatesUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateCustomTemplateRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CustomTemplateResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateCustomTemplateRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(CustomTemplateController.BASE_PATH)
public class CustomTemplateController {

    public static final String BASE_PATH = "/api/v1/profiles/custom-templates";

    private final ManageCustomTemplatesUseCase manageCustomTemplatesUseCase;

    public CustomTemplateController(ManageCustomTemplatesUseCase manageCustomTemplatesUseCase) {
        this.manageCustomTemplatesUseCase = manageCustomTemplatesUseCase;
    }

    @GetMapping
    public ResponseEntity<List<CustomTemplateResponse>> listOwned(
            @AuthenticationPrincipal AuthenticatedAccount principal) {
        List<CustomTemplateResponse> responses = manageCustomTemplatesUseCase
                .listOwned(principal.accountId())
                .stream()
                .map(CustomTemplateResponse::from)
                .toList();
        return ResponseEntity.ok(responses);
    }

    @PostMapping
    public ResponseEntity<CustomTemplateResponse> create(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @Valid @RequestBody CreateCustomTemplateRequest request) {
        CustomTemplateView created = manageCustomTemplatesUseCase.create(new CreateCustomTemplateCommand(
                principal.accountId(), request.name(), request.baseTemplateId(), request.tokens()));
        URI location = URI.create(BASE_PATH + "/" + created.id());
        return ResponseEntity.created(location).body(CustomTemplateResponse.from(created));
    }

    @PatchMapping("/{customTemplateId}")
    public ResponseEntity<CustomTemplateResponse> update(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("customTemplateId") String rawId,
            @Valid @RequestBody UpdateCustomTemplateRequest request) {
        UUID templateId = UuidPathParser.parseOrDeny(rawId);
        CustomTemplateView updated = manageCustomTemplatesUseCase.update(new UpdateCustomTemplateCommand(
                principal.accountId(), templateId, request.name(), request.baseTemplateId(), request.tokens()));
        return ResponseEntity.ok(CustomTemplateResponse.from(updated));
    }

    @DeleteMapping("/{customTemplateId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("customTemplateId") String rawId) {
        UUID templateId = UuidPathParser.parseOrDeny(rawId);
        manageCustomTemplatesUseCase.delete(principal.accountId(), templateId);
        return ResponseEntity.noContent().build();
    }
}
