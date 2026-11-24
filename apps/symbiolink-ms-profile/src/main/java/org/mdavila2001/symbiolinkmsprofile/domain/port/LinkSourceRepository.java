package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;

public interface LinkSourceRepository {

    List<LinkSource> searchActive(String query, LinkSourceCategory category);

    List<LinkSource> findAllOrdered();

    Optional<LinkSource> findById(UUID id);

    Optional<LinkSource> findByCode(LinkSourceCode code);

    LinkSource save(LinkSource linkSource);
}
