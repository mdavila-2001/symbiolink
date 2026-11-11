package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ClaimUsernameUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateProfileUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ClaimUsernameRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateProfileRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ProfileResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ProfileController.PROFILES_BASE_PATH)
public class ProfileController {

    public static final String PROFILES_BASE_PATH = "/api/v1/profiles";

    private final CreateProfileUseCase createProfileUseCase;
    private final ClaimUsernameUseCase claimUsernameUseCase;
    private final org.mdavila2001.symbiolinkmsprofile.application.usecase.ListProfilesUseCase listProfilesUseCase;
    private final org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase;
    private final org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase createContentBlockUseCase;

    public ProfileController(
            CreateProfileUseCase createProfileUseCase,
            ClaimUsernameUseCase claimUsernameUseCase,
            org.mdavila2001.symbiolinkmsprofile.application.usecase.ListProfilesUseCase listProfilesUseCase,
            org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase,
            org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase createContentBlockUseCase) {
        this.createProfileUseCase = createProfileUseCase;
        this.claimUsernameUseCase = claimUsernameUseCase;
        this.listProfilesUseCase = listProfilesUseCase;
        this.updateProfileCustomizationUseCase = updateProfileCustomizationUseCase;
        this.createContentBlockUseCase = createContentBlockUseCase;
    }

    @org.springframework.web.bind.annotation.GetMapping
    public ResponseEntity<java.util.List<ProfileResponse>> listProfiles(
            @AuthenticationPrincipal AuthenticatedAccount principal) {
        var views = listProfilesUseCase.execute(principal.accountId());
        var responses = views.stream().map(ProfileResponse::from).toList();
        return ResponseEntity.ok(responses);
    }

    @PostMapping
    public ResponseEntity<ProfileResponse> createProfile(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @Valid @RequestBody(required = false) CreateProfileRequest request) {
        Optional<String> displayName = request != null
                ? request.optionalDisplayName()
                : Optional.empty();
        CreateProfileCommand command =
                new CreateProfileCommand(principal.accountId(), displayName);
        ProfileView view = createProfileUseCase.execute(command);
        URI location = URI.create(PROFILES_BASE_PATH + "/" + view.id());
        return ResponseEntity.created(location).body(ProfileResponse.from(view));
    }

    @PostMapping("/{id}/claim-username")
    public ResponseEntity<ProfileResponse> claimUsername(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody ClaimUsernameRequest request) {
        UUID profileId = parseProfileIdOrDeny(rawProfileId);
        ClaimUsernameCommand command = new ClaimUsernameCommand(
                profileId, principal.accountId(), request.username());
        ProfileView view = claimUsernameUseCase.execute(command);
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @org.springframework.web.bind.annotation.PatchMapping("/{id}/details")
    public ResponseEntity<ProfileResponse> updateDetails(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateDetailsRequest request) {
        UUID profileId = parseProfileIdOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.updateDetails(
                principal.accountId(), profileId, request.displayName(), request.bio());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @org.springframework.web.bind.annotation.PatchMapping("/{id}/avatar")
    public ResponseEntity<ProfileResponse> updateAvatar(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @RequestBody org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateAvatarRequest request) {
        UUID profileId = parseProfileIdOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.updateAvatar(
                principal.accountId(), profileId, request.avatarUrl());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @org.springframework.web.bind.annotation.PatchMapping("/{id}/template")
    public ResponseEntity<ProfileResponse> selectTemplate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody org.mdavila2001.symbiolinkmsprofile.presentation.dto.SelectTemplateRequest request) {
        UUID profileId = parseProfileIdOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.selectTemplate(
                principal.accountId(), profileId, request.themeId());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PostMapping("/{id}/blocks")
    public ResponseEntity<Void> createBlock(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateBlockRequest request) {
        UUID profileId = parseProfileIdOrDeny(rawProfileId);
        createContentBlockUseCase.execute(
                principal.accountId(),
                profileId,
                request.parentBlockId(),
                request.type(),
                request.sortOrder(),
                request.configuration() != null ? request.configuration() : "{}");
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED).build();
    }

    private UUID parseProfileIdOrDeny(String rawProfileId) {
        try {
            return UUID.fromString(rawProfileId);
        } catch (IllegalArgumentException ex) {
            throw new ProfileAccessDeniedException();
        }
    }
}
