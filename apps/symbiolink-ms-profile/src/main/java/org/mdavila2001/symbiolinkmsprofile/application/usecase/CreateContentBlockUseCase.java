package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContainerContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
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

    public CreateContentBlockUseCase(
            ProfileRepository profileRepository,
            ContentBlockRepository blockRepository) {
        this.profileRepository = profileRepository;
        this.blockRepository = blockRepository;
    }

    @Transactional
    public ContentBlock execute(
            UUID accountIdRaw,
            UUID profileIdRaw,
            Optional<UUID> parentBlockIdRaw,
            String typeRaw,
            int sortOrder,
            String configuration) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileIdRaw);
        }

        BlockId blockId = BlockId.newId();
        Optional<BlockId> parent = parentBlockIdRaw.map(BlockId::new);
        BlockType type = BlockType.valueOf(typeRaw);

        ContentBlock block;
        if (type == BlockType.CONTAINER) {
            block = new ContainerContentBlock(blockId, profileId, parent, sortOrder, true, configuration);
        } else {
            block = new LeafContentBlock(blockId, profileId, parent, type, sortOrder, true, configuration);
        }
        return blockRepository.save(block);
    }
}
