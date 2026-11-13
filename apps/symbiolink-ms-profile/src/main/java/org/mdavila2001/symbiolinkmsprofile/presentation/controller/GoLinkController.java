package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import java.net.URI;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ResolveGoLinkUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class GoLinkController {

    private final ResolveGoLinkUseCase resolveGoLinkUseCase;

    public GoLinkController(ResolveGoLinkUseCase resolveGoLinkUseCase) {
        this.resolveGoLinkUseCase = resolveGoLinkUseCase;
    }

    @GetMapping("/go/{linkId}")
    public ResponseEntity<Void> redirectShort(@PathVariable("linkId") String rawLinkId) {
        return performRedirect(rawLinkId);
    }

    @GetMapping("/api/v1/go/{linkId}")
    public ResponseEntity<Void> redirectApi(@PathVariable("linkId") String rawLinkId) {
        return performRedirect(rawLinkId);
    }

    private ResponseEntity<Void> performRedirect(String rawLinkId) {
        UUID linkId = parseLinkId(rawLinkId);
        String targetUrl = resolveGoLinkUseCase.execute(linkId);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(targetUrl))
                .build();
    }

    private UUID parseLinkId(String rawLinkId) {
        try {
            return UUID.fromString(rawLinkId);
        } catch (IllegalArgumentException ex) {
            throw new LinkNotFoundException(rawLinkId);
        }
    }
}
