package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContainerContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ContentBlockJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.ContentBlockJpaRepository;
import org.springframework.stereotype.Component;

@Component
public class JpaContentBlockRepositoryAdapter implements ContentBlockRepository {

    private final ContentBlockJpaRepository repository;

    public JpaContentBlockRepositoryAdapter(ContentBlockJpaRepository repository) {
        this.repository = repository;
    }

    @Override
    public ContentBlock save(ContentBlock block) {
        Instant now = Instant.now();
        ContentBlockJpaEntity entity = repository.findById(block.id().value()).orElseGet(ContentBlockJpaEntity::new);
        if (entity.getId() == null) {
            entity.setId(block.id().value());
            entity.setCreatedAt(now);
        }
        entity.setProfileId(block.profileId().value());
        entity.setParentBlockId(block.parentBlockId().map(BlockId::value).orElse(null));
        entity.setType(block.type().name());
        entity.setSortOrder(block.sortOrder());
        entity.setActive(block.isActive());
        entity.setConfiguration(block.configuration());
        entity.setUpdatedAt(now);

        repository.save(entity);
        return block;
    }

    @Override
    public Optional<ContentBlock> findById(BlockId id) {
        return repository.findById(id.value()).map(this::toDomain);
    }

    @Override
    public List<ContentBlock> findByProfileId(ProfileId profileId) {
        return repository.findByProfileIdOrderBySortOrderAsc(profileId.value()).stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public List<ContentBlock> findByProfileIdAndType(ProfileId profileId, BlockType type) {
        return repository.findByProfileIdAndTypeOrderBySortOrderAsc(profileId.value(), type.name())
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public List<ContentBlock> findSocialGroupsContaining(UUID socialId) {
        String probe = "{\"socialLinks\":[{\"id\":\"" + socialId + "\"}]}";
        return repository.findSocialGroupsByProbe(probe)
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public void delete(BlockId id) {
        repository.deleteById(id.value());
    }

    private ContentBlock toDomain(ContentBlockJpaEntity entity) {
        BlockType type = BlockType.valueOf(entity.getType());
        Optional<BlockId> parent = Optional.ofNullable(entity.getParentBlockId()).map(BlockId::new);
        if (type == BlockType.CONTAINER) {
            return new ContainerContentBlock(
                    new BlockId(entity.getId()),
                    new ProfileId(entity.getProfileId()),
                    parent,
                    entity.getSortOrder(),
                    entity.isActive(),
                    entity.getConfiguration());
        }
        return new LeafContentBlock(
                new BlockId(entity.getId()),
                new ProfileId(entity.getProfileId()),
                parent,
                type,
                entity.getSortOrder(),
                entity.isActive(),
                entity.getConfiguration());
    }
}
