package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import org.mdavila2001.symbiolinkmsprofile.application.dto.PublicProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.GetPublicProfileUseCase;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/profiles")
public class PublicProfileController {

    private final GetPublicProfileUseCase getPublicProfileUseCase;

    public PublicProfileController(GetPublicProfileUseCase getPublicProfileUseCase) {
        this.getPublicProfileUseCase = getPublicProfileUseCase;
    }

    @GetMapping("/{username}")
    public ResponseEntity<PublicProfileView> getPublicProfile(@PathVariable("username") String username) {
        PublicProfileView view = getPublicProfileUseCase.execute(username);
        return ResponseEntity.ok(view);
    }
}
