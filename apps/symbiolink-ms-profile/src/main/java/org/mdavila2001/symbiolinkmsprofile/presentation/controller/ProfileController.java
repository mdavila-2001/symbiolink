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

    public ProfileController(
            CreateProfileUseCase createProfileUseCase,
            ClaimUsernameUseCase claimUsernameUseCase) {
        this.createProfileUseCase = createProfileUseCase;
        this.claimUsernameUseCase = claimUsernameUseCase;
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

    private UUID parseProfileIdOrDeny(String rawProfileId) {
        try {
            return UUID.fromString(rawProfileId);
        } catch (IllegalArgumentException ex) {
            throw new ProfileAccessDeniedException();
        }
    }
}
