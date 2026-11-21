package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateSocialLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetSocialLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateSocialLinksUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.SocialLinkItemRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.SocialLinksResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateSocialLinksRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profiles/{profileId}/social-links")
public class SocialLinksController {

    private final GetSocialLinksUseCase getSocialLinksUseCase;
    private final UpdateSocialLinksUseCase updateSocialLinksUseCase;

    public SocialLinksController(
            GetSocialLinksUseCase getSocialLinksUseCase,
            UpdateSocialLinksUseCase updateSocialLinksUseCase) {
        this.getSocialLinksUseCase = Objects.requireNonNull(
                getSocialLinksUseCase, "getSocialLinksUseCase must not be null");
        this.updateSocialLinksUseCase = Objects.requireNonNull(
                updateSocialLinksUseCase, "updateSocialLinksUseCase must not be null");
    }

    @GetMapping
    public ResponseEntity<SocialLinksResponse> getSocialLinks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        List<SocialLinkView> views = getSocialLinksUseCase.execute(principal.accountId(), profileId);
        return ResponseEntity.ok(SocialLinksResponse.fromViews(profileId, views));
    }

    @PutMapping
    public ResponseEntity<SocialLinksResponse> replaceSocialLinks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @RequestBody(required = false) UpdateSocialLinksRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        UpdateSocialLinksCommand command = toCommand(request);
        List<SocialLinkView> updated = updateSocialLinksUseCase.execute(
                principal.accountId(), profileId, command);
        return ResponseEntity.ok(SocialLinksResponse.fromViews(profileId, updated));
    }

    private static UpdateSocialLinksCommand toCommand(UpdateSocialLinksRequest request) {
        if (request == null || request.socialLinks() == null) {
            throw new InvalidSocialLinkException("socialLinks array is required.");
        }
        List<UpdateSocialLinksCommand.SocialLinkItem> items = request.socialLinks().stream()
                .map(SocialLinksController::toCommandItem)
                .toList();
        return new UpdateSocialLinksCommand(items);
    }

    private static UpdateSocialLinksCommand.SocialLinkItem toCommandItem(SocialLinkItemRequest item) {
        if (item == null) {
            throw new InvalidSocialLinkException("Social link entry must not be null.");
        }
        return new UpdateSocialLinksCommand.SocialLinkItem(item.id(), item.platform(), item.url());
    }
}
