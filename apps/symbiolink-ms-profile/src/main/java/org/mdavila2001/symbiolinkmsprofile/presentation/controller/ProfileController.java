package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ClaimUsernameUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateProfileUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListProfilesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateProfileCustomizationUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.BlockResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ClaimUsernameRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateBlockRequest;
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
    private static final String BLOCKS_SEGMENT = "/blocks/";
    private static final String EMPTY_CONFIG = "{}";

    private final CreateProfileUseCase createProfileUseCase;
    private final ClaimUsernameUseCase claimUsernameUseCase;
    private final ListProfilesUseCase listProfilesUseCase;
    private final UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase;
    private final CreateContentBlockUseCase createContentBlockUseCase;

    public ProfileController(
            CreateProfileUseCase createProfileUseCase,
            ClaimUsernameUseCase claimUsernameUseCase,
            ListProfilesUseCase listProfilesUseCase,
            UpdateProfileCustomizationUseCase updateProfileCustomizationUseCase,
            CreateContentBlockUseCase createContentBlockUseCase) {
        this.createProfileUseCase = createProfileUseCase;
        this.claimUsernameUseCase = claimUsernameUseCase;
        this.listProfilesUseCase = listProfilesUseCase;
        this.updateProfileCustomizationUseCase = updateProfileCustomizationUseCase;
        this.createContentBlockUseCase = createContentBlockUseCase;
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
            @RequestBody UpdateAvatarRequest request) {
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

    @PostMapping("/{id}/blocks")
    public ResponseEntity<BlockResponse> createBlock(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("id") String rawProfileId,
            @Valid @RequestBody CreateBlockRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        String config = request.configuration() != null ? request.configuration() : EMPTY_CONFIG;
        CreateBlockCommand command = new CreateBlockCommand(
                principal.accountId(),
                profileId,
                request.parentBlockId(),
                request.type(),
                request.sortOrder(),
                config);
        BlockView view = createContentBlockUseCase.execute(command);
        URI location = URI.create(PROFILES_BASE_PATH + "/" + profileId + BLOCKS_SEGMENT + view.id());
        return ResponseEntity.created(location).body(BlockResponse.from(view));
    }
}
