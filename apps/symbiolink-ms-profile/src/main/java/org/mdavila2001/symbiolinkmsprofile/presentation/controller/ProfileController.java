package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateProfileUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateProfileRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ProfileResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ProfileController.PROFILES_BASE_PATH)
public class ProfileController {

    public static final String PROFILES_BASE_PATH = "/api/v1/profiles";

    private final CreateProfileUseCase createProfileUseCase;

    public ProfileController(CreateProfileUseCase createProfileUseCase) {
        this.createProfileUseCase = createProfileUseCase;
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
}
