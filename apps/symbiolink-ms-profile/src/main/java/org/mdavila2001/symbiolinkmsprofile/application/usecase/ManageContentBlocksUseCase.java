package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderBlocksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.validation.ContentBlockConfigValidator;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ManageContentBlocksUseCase {

    private final ProfileRepository profileRepository;
    private final ContentBlockRepository blockRepository;
    private final ContentBlockConfigValidator configValidator;

    public ManageContentBlocksUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository blockRepository,
            ContentBlockConfigValidator configValidator) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository must not be null");
        this.blockRepository = Objects.requireNonNull(blockRepository, "blockRepository must not be null");
        this.configValidator = Objects.requireNonNull(configValidator, "configValidator must not be null");
    }

    @Transactional(readOnly = true)
    public List<BlockView> list(UUID accountIdRaw, UUID profileIdRaw) {
        ProfileId profileId = requireOwnedProfileId(accountIdRaw, profileIdRaw);
        return listCustomBlocksOrdered(profileId).stream()
                .map(BlockView::fromDomain)
                .toList();
    }

    @Transactional
    public BlockView update(UpdateBlockCommand command) {
        Objects.requireNonNull(command, "UpdateBlockCommand must not be null");
        ProfileId profileId = requireOwnedProfileId(command.accountId(), command.profileId());
        ContentBlock block = requireOwnedBlock(profileId, command.accountId(), command.blockId());
        applyBlockUpdates(block, command);
        return BlockView.fromDomain(blockRepository.save(block));
    }

    @Transactional
    public void delete(UUID accountIdRaw, UUID profileIdRaw, UUID blockIdRaw) {
        ProfileId profileId = requireOwnedProfileId(accountIdRaw, profileIdRaw);
        ContentBlock block = requireOwnedBlock(profileId, accountIdRaw, blockIdRaw);
        blockRepository.delete(block.id());
    }

    @Transactional
    public List<BlockView> reorder(ReorderBlocksCommand command) {
        Objects.requireNonNull(command, "ReorderBlocksCommand must not be null");
        ProfileId profileId = requireOwnedProfileId(command.accountId(), command.profileId());
        validateRequestedBlockIds(command.blockIds());
        List<ContentBlock> existing = listCustomBlocksOrdered(profileId);
        validateBlockIdMatch(existing, command);
        return saveReorderedBlocks(existing, command.blockIds());
    }

    private ProfileId requireOwnedProfileId(UUID accountIdRaw, UUID profileIdRaw) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        profileRepository.findByIdAndAccountId(profileId, accountId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        return profileId;
    }

    private ContentBlock requireOwnedBlock(ProfileId profileId, UUID accountIdRaw, UUID blockIdRaw) {
        BlockId blockId = new BlockId(blockIdRaw);
        ContentBlock block = blockRepository.findById(blockId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileId.value()));
        if (!block.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileId.value());
        }
        return block;
    }

    private void applyBlockUpdates(ContentBlock block, UpdateBlockCommand command) {
        command.configuration().ifPresent(cfg -> block.updateConfiguration(configValidator.validate(block.type(), cfg)));
        command.active().ifPresent(active -> applyActiveFlag(block, active));
        command.sortOrder().ifPresent(block::updateSortOrder);
    }

    private void applyActiveFlag(ContentBlock block, boolean active) {
        if (active) {
            block.activate();
        } else {
            block.deactivate();
        }
    }

    private List<ContentBlock> listCustomBlocksOrdered(ProfileId profileId) {
        return blockRepository.findByProfileId(profileId).stream()
                .filter(block -> block.type().isCustomContent())
                .sorted(Comparator.comparingInt(ContentBlock::sortOrder))
                .toList();
    }

    private void validateRequestedBlockIds(List<UUID> requestedIds) {
        if (requestedIds == null || requestedIds.isEmpty() || requestedIds.stream().anyMatch(Objects::isNull)) {
            throw new InvalidBlockException("Reorder request must include a non-empty list of block IDs");
        }
    }

    private void validateBlockIdMatch(List<ContentBlock> existing, ReorderBlocksCommand command) {
        Set<UUID> existingIds = existing.stream()
                .map(block -> block.id().value())
                .collect(Collectors.toSet());
        Set<UUID> requestedIds = new HashSet<>(command.blockIds());
        if (!existingIds.containsAll(requestedIds)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }
        if (command.blockIds().size() != requestedIds.size() || !requestedIds.containsAll(existingIds)) {
            throw new InvalidBlockException("Reorder request must contain every custom block exactly once");
        }
    }

    private List<BlockView> saveReorderedBlocks(List<ContentBlock> existing, List<UUID> orderedIds) {
        Map<UUID, ContentBlock> byId = existing.stream()
                .collect(Collectors.toMap(block -> block.id().value(), block -> block));
        List<BlockView> updatedViews = new ArrayList<>(orderedIds.size());
        for (int index = 0; index < orderedIds.size(); index++) {
            ContentBlock block = byId.get(orderedIds.get(index));
            block.updateSortOrder(index);
            updatedViews.add(BlockView.fromDomain(blockRepository.save(block)));
        }
        return updatedViews;
    }
}
