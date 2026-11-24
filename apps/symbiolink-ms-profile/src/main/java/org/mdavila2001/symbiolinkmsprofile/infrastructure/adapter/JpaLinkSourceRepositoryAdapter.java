package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.LinkSourceJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.LinkSourceJpaRepository;
import org.springframework.stereotype.Component;

@Component
public class JpaLinkSourceRepositoryAdapter implements LinkSourceRepository {

    private final LinkSourceJpaRepository repository;

    public JpaLinkSourceRepositoryAdapter(LinkSourceJpaRepository repository) {
        this.repository = repository;
    }

    @Override
    public List<LinkSource> searchActive(String query, LinkSourceCategory category) {
        return repository.findAllByActiveTrueOrderBySortOrderAscNameAsc().stream()
                .map(this::toDomain)
                .filter(source -> category == null || source.category() == category)
                .filter(source -> source.matchesQuery(query))
                .toList();
    }

    @Override
    public List<LinkSource> findAllOrdered() {
        return repository.findAllByOrderBySortOrderAscNameAsc().stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<LinkSource> findById(UUID id) {
        return repository.findById(id).map(this::toDomain);
    }

    @Override
    public Optional<LinkSource> findByCode(LinkSourceCode code) {
        return repository.findByCode(code.value()).map(this::toDomain);
    }

    @Override
    public LinkSource save(LinkSource source) {
        LinkSourceJpaEntity entity = repository.findById(source.id()).orElseGet(LinkSourceJpaEntity::new);
        entity.setId(source.id());
        entity.setCode(source.code().value());
        entity.setName(source.name());
        entity.setCategory(source.category().name());
        entity.setIconKey(source.iconKey());
        entity.setIconUrl(source.iconUrl().orElse(null));
        entity.setBaseUrl(source.baseUrl());
        entity.setUrlPlaceholder(source.urlPlaceholder());
        entity.setBrandColor(source.brandColor().orElse(null));
        entity.setActive(source.active());
        entity.setSortOrder(source.sortOrder());
        entity.setCreatedAt(source.createdAt());
        entity.setUpdatedAt(source.updatedAt());
        return toDomain(repository.save(entity));
    }

    private LinkSource toDomain(LinkSourceJpaEntity entity) {
        return new LinkSource(
                entity.getId(),
                LinkSourceCode.of(entity.getCode()),
                entity.getName(),
                LinkSourceCategory.fromRaw(entity.getCategory()),
                entity.getIconKey(),
                Optional.ofNullable(entity.getIconUrl()),
                entity.getBaseUrl(),
                entity.getUrlPlaceholder(),
                Optional.ofNullable(entity.getBrandColor()),
                entity.isActive(),
                entity.getSortOrder(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
