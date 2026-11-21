package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ClaimUsernameUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateProfileUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListProfilesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateProfileCustomizationUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.AssignCustomTemplateRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ClaimUsernameRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateProfileRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ProfileResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.SelectTemplateRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateAvatarRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateBrandingRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateDetailsRequest;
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
@RequestMapping(ProfileController.PROFILES_BASE_PATH)
public class ProfileController {

    public static final String PROFILES_BASE_PATH = "/api/v1/profiles";

    private final CreateProfileUseCase createProfileUseCase;
    private final ClaimUsernameUseCase claimUsernameUseCase;
    private final ListProfilesUseCase listProfilesUseCase;
    private final UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase;

    public ProfileController(
            CreateProfileUseCase createProfileUseCase,
            ClaimUsernameUseCase claimUsernameUseCase,
            ListProfilesUseCase listProfilesUseCase,
            UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase) {
        this.createProfileUseCase = createProfileUseCase;
        this.claimUsernameUseCase = claimUsernameUseCase;
        this.listProfilesUseCase = listProfilesUseCase;
        this.updateProfileCustomizationUseCase = updateProfileCustomizationUseCase;
    }

    @GetMapping
    public ResponseEntity<List<ProfileResponse>> listProfiles(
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
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ClaimUsernameCommand command = new ClaimUsernameCommand(
                profileId, principal.accountId(), request.username());
        ProfileView view = claimUsernameUseCase.execute(command);
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PatchMapping("/{id}/details")
    public ResponseEntity<ProfileResponse> updateDetails(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody UpdateDetailsRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.updateDetails(
                principal.accountId(), profileId, request.displayName(), request.bio());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PatchMapping("/{id}/avatar")
    public ResponseEntity<ProfileResponse> updateAvatar(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody UpdateAvatarRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.updateAvatar(
                principal.accountId(), profileId, request.avatarUrl());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PatchMapping("/{id}/template")
    public ResponseEntity<ProfileResponse> selectTemplate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody SelectTemplateRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.selectTemplate(
                principal.accountId(), profileId, request.themeId());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PatchMapping("/{id}/custom-template")
    public ResponseEntity<ProfileResponse> assignCustomTemplate(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @RequestBody(required = false) AssignCustomTemplateRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        Optional<UUID> customTemplateId = request != null
                ? Optional.ofNullable(request.customTemplateId())
                : Optional.empty();
        ProfileView view = updateProfileCustomizationUseCase.assignCustomTemplate(
                principal.accountId(), profileId, customTemplateId);
        return ResponseEntity.ok(ProfileResponse.from(view));
    }

    @PatchMapping("/{id}/branding")
    public ResponseEntity<ProfileResponse> updateBranding(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody UpdateBrandingRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ProfileView view = updateProfileCustomizationUseCase.updateHideBranding(
                principal.accountId(), profileId, request.hideBranding());
        return ResponseEntity.ok(ProfileResponse.from(view));
    }
}
