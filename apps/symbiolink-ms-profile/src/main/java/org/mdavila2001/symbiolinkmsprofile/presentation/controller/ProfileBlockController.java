package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderBlocksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ManageContentBlocksUseCase;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.BlockResponse;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.CreateBlockRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.ReorderBlocksRequest;
import org.mdavila2001.symbiolinkmsprofile.presentation.dto.UpdateBlockRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ProfileBlockController.BLOCKS_BASE_PATH)
public class ProfileBlockController {

    public static final String BLOCKS_BASE_PATH = "/api/v1/profiles/{profileId}/blocks";
    private static final String BLOCKS_SEGMENT = "/blocks/";
    private static final String EMPTY_CONFIG = "{}";

    private final CreateContentBlockUseCase createContentBlockUseCase;
    private final ManageContentBlocksUseCase manageContentBlocksUseCase;

    public ProfileBlockController(
            CreateContentBlockUseCase createContentBlockUseCase,
            ManageContentBlocksUseCase manageContentBlocksUseCase) {
        this.createContentBlockUseCase = Objects.requireNonNull(
                createContentBlockUseCase, "createContentBlockUseCase must not be null");
        this.manageContentBlocksUseCase = Objects.requireNonNull(
                manageContentBlocksUseCase, "manageContentBlocksUseCase must not be null");
    }

    @GetMapping
    public ResponseEntity<List<BlockResponse>> listBlocks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        List<BlockResponse> responses = manageContentBlocksUseCase
                .list(principal.accountId(), profileId)
                .stream()
                .map(BlockResponse::from)
                .toList();
        return ResponseEntity.ok(responses);
    }

    @PostMapping
    public ResponseEntity<BlockResponse> createBlock(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @Valid @RequestBody CreateBlockRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        Optional<UUID> parentId = request.parentBlockId() != null ? request.parentBlockId() : Optional.empty();
        String config = request.configuration() != null ? request.configuration() : EMPTY_CONFIG;
        CreateBlockCommand command = new CreateBlockCommand(
                principal.accountId(), profileId, parentId, request.type(), request.sortOrder(), config);
        BlockView view = createContentBlockUseCase.execute(command);
        URI location = URI.create(ProfileController.PROFILES_BASE_PATH + "/" + profileId + BLOCKS_SEGMENT + view.id());
        return ResponseEntity.created(location).body(BlockResponse.from(view));
    }

    @PatchMapping("/{blockId}")
    public ResponseEntity<BlockResponse> updateBlock(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("blockId") String rawBlockId,
            @Valid @RequestBody UpdateBlockRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        UUID blockId = UuidPathParser.parseOrDeny(rawBlockId);
        UpdateBlockCommand command = new UpdateBlockCommand(
                principal.accountId(), profileId, blockId,
                request.configuration(), request.active(), request.sortOrder());
        return ResponseEntity.ok(BlockResponse.from(manageContentBlocksUseCase.update(command)));
    }

    @DeleteMapping("/{blockId}")
    public ResponseEntity<Void> deleteBlock(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @PathVariable("blockId") String rawBlockId) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        UUID blockId = UuidPathParser.parseOrDeny(rawBlockId);
        manageContentBlocksUseCase.delete(principal.accountId(), profileId, blockId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/reorder")
    public ResponseEntity<List<BlockResponse>> reorderBlocks(
            @AuthenticationPrincipal AuthenticatedAccount principal,
            @PathVariable("profileId") String rawProfileId,
            @Valid @RequestBody ReorderBlocksRequest request) {
        UUID profileId = UuidPathParser.parseOrDeny(rawProfileId);
        ReorderBlocksCommand command = new ReorderBlocksCommand(
                principal.accountId(), profileId, request.blockIds());
        List<BlockResponse> responses = manageContentBlocksUseCase.reorder(command).stream()
                .map(BlockResponse::from)
                .toList();
        return ResponseEntity.ok(responses);
    }
}
