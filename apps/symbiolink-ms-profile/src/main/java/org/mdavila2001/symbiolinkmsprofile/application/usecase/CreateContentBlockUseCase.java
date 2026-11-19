package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.validation.ContentBlockConfigValidator;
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateContentBlockUseCase {

    public static final int MAX_CUSTOM_BLOCKS = 20;

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository blockRepository;
    private final ContentBlockConfigValidator configValidator;

    @Autowired
    public CreateContentBlockUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository blockRepository,
            ContentBlockConfigValidator configValidator) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.blockRepository = Objects.requireNonNull(blockRepository, "blockRepository must not be null");
        this.configValidator = Objects.requireNonNull(configValidator, "configValidator must not be null");
    }

    public CreateContentBlockUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository blockRepository,
            ObjectMapper objectMapper) {
        this(profileRepository, blockRepository, new ContentBlockConfigValidator(objectMapper));
    }

    @Transactional
    public BlockView execute(CreateBlockCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        assertProfileOwnership(command.accountId(), profileId);
        Optional<BlockId> parentId = resolveValidatedParent(command, profileId);
        BlockType type = BlockType.fromRaw(command.type());
        enforceCustomBlockQuota(profileId, type);
        String validatedConfig = configValidator.validate(type, command.configuration());

        ContentBlock saved = blockRepository.save(createBlockEntity(command, type, parentId, validatedConfig));
        return BlockView.fromDomain(saved);
    }

    private void enforceCustomBlockQuota(ProfileId profileId, BlockType type) {
        if (!type.isCustomContent()) {
            return;
        }
        long customCount = blockRepository.findByProfileId(profileId).stream()
                .filter(block -> block.type().isCustomContent())
                .count();
        if (customCount >= MAX_CUSTOM_BLOCKS) {
            throw new InvalidBlockException(
                    "Maximum number of custom content blocks (" + MAX_CUSTOM_BLOCKS + ") reached");
        }
    }

    private ContentBlock createBlockEntity(
            CreateBlockCommand command,
            BlockType type,
            Optional<BlockId> parentId,
            String validatedConfig) {
        BlockId blockId = BlockId.newId();
        ProfileId profileId = new ProfileId(command.profileId());
        if (type == BlockType.CONTAINER) {
            return new ContainerContentBlock(
                    blockId, profileId, parentId, command.sortOrder(), true, validatedConfig);
        }
        return new LeafContentBlock(
                blockId, profileId, parentId, type, command.sortOrder(), true, validatedConfig);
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
}
