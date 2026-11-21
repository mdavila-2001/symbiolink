package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.LinkJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.LinkJpaRepository;
import org.springframework.stereotype.Component;

@Component
public class JpaLinkRepositoryAdapter implements LinkRepository {

    private final LinkJpaRepository repository;

    public JpaLinkRepositoryAdapter(LinkJpaRepository repository) {
        this.repository = repository;
    }

    @Override
    public ProfileLink save(ProfileLink link) {
        Instant now = Instant.now();
        LinkJpaEntity entity = repository.findById(link.id().value()).orElseGet(LinkJpaEntity::new);
        if (entity.getId() == null) {
            entity.setId(link.id().value());
            entity.setCreatedAt(now);
        }
        entity.setProfileId(link.profileId().value());
        entity.setTitle(link.title().value());
        entity.setSubtitle(link.subtitle().orElse(null));
        entity.setUrl(link.url().value());
        entity.setIconUrl(link.iconUrl().orElse(null));
        entity.setSourceCode(link.sourceCode().orElse(null));
        entity.setIconKey(link.iconKey().orElse(null));
        entity.setSortOrder(link.sortOrder());
        entity.setActive(link.isActive());
        entity.setScheduleStart(link.scheduleStart().orElse(null));
        entity.setScheduleEnd(link.scheduleEnd().orElse(null));
        entity.setUpdatedAt(now);

        repository.save(entity);
        return link;
    }

    @Override
    public Optional<ProfileLink> findById(LinkId id) {
        return repository.findById(id.value()).map(this::toDomain);
    }

    @Override
    public List<ProfileLink> findByProfileId(ProfileId profileId) {
        return repository.findByProfileIdOrderBySortOrderAsc(profileId.value()).stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public List<ProfileLink> findActiveByProfileId(ProfileId profileId) {
        return repository.findByProfileIdAndActiveTrueOrderBySortOrderAsc(profileId.value()).stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public long countActiveByProfileId(ProfileId profileId) {
        return repository.countByProfileIdAndActiveTrue(profileId.value());
    }

    @Override
    public void delete(LinkId id) {
        repository.deleteById(id.value());
    }

    private ProfileLink toDomain(LinkJpaEntity entity) {
        return new ProfileLink(
                LinkId.of(entity.getId()),
                new ProfileId(entity.getProfileId()),
                LinkTitle.of(entity.getTitle()),
                Optional.ofNullable(entity.getSubtitle()),
                LinkUrl.of(entity.getUrl()),
                Optional.ofNullable(entity.getIconUrl()),
                Optional.ofNullable(entity.getSourceCode()),
                Optional.ofNullable(entity.getIconKey()),
                entity.getSortOrder(),
                entity.isActive(),
                Optional.ofNullable(entity.getScheduleStart()),
                Optional.ofNullable(entity.getScheduleEnd()));
    }
}
