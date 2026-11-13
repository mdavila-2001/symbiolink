package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContainerContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateContentBlockUseCase {

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository blockRepository;
    private final ObjectMapper objectMapper;

    public CreateContentBlockUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository blockRepository,
            ObjectMapper objectMapper) {
        this.profileRepository = profileRepository;
        this.blockRepository = blockRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public BlockView execute(CreateBlockCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        assertProfileOwnership(command.accountId(), profileId);
        Optional<BlockId> parentId = resolveValidatedParent(command, profileId);
        BlockType type = BlockType.fromRaw(command.type());
        validateJsonObjectConfig(command.configuration());

        ContentBlock saved = blockRepository.save(createBlockEntity(command, type, parentId));
        return BlockView.fromDomain(saved);
    }

    private ContentBlock createBlockEntity(
            CreateBlockCommand command,
            BlockType type,
            Optional<BlockId> parentId) {
        BlockId blockId = BlockId.newId();
        ProfileId profileId = new ProfileId(command.profileId());
        if (type == BlockType.CONTAINER) {
            return new ContainerContentBlock(
                    blockId, profileId, parentId, command.sortOrder(), true, command.configuration());
        }
        return new LeafContentBlock(
                blockId, profileId, parentId, type, command.sortOrder(), true, command.configuration());
    }

    private void assertProfileOwnership(UUID accountIdRaw, ProfileId profileId) {
        AccountId accountId = new AccountId(accountIdRaw);
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileId.value()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileId.value());
        }
    }

    private Optional<BlockId> resolveValidatedParent(CreateBlockCommand command, ProfileId profileId) {
        if (command.parentBlockId().isEmpty()) {
            return Optional.empty();
        }
        BlockId parentId = new BlockId(command.parentBlockId().get());
        ContentBlock parent = blockRepository.findById(parentId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), profileId.value()));
        if (!parent.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(command.accountId(), profileId.value());
        }
        if (parent.type() != BlockType.CONTAINER) {
            throw new InvalidBlockException("Parent block must be a CONTAINER block");
        }
        return Optional.of(parentId);
    }

    private String validateJsonObjectConfig(String rawConfiguration) {
        if (rawConfiguration == null || rawConfiguration.isBlank()) {
            throw new InvalidBlockException("Block configuration must be a JSON object");
        }
        try {
            JsonNode tree = objectMapper.readTree(rawConfiguration);
            if (!tree.isObject()) {
                throw new InvalidBlockException("Block configuration must be a JSON object");
            }
            return rawConfiguration;
        } catch (JsonProcessingException ex) {
            throw new InvalidBlockException("Block configuration must be valid JSON");
        }
    }
}
