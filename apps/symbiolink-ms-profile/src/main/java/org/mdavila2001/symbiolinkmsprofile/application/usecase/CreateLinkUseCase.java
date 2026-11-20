package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateLinkUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final EntitlementsRepository entitlementsRepository;
    private final Optional<LinkSourceRepository> linkSourceRepository;

    @Autowired
    public CreateLinkUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            EntitlementsRepository entitlementsRepository,
            LinkSourceRepository linkSourceRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.entitlementsRepository = entitlementsRepository;
        this.linkSourceRepository = Optional.of(linkSourceRepository);
    }

    public CreateLinkUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            EntitlementsRepository entitlementsRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.entitlementsRepository = entitlementsRepository;
        this.linkSourceRepository = Optional.empty();
    }

    @Transactional
    public LinkView execute(CreateLinkCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }

        Entitlements entitlements = entitlementsRepository.findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);

        long activeCount = linkRepository.countActiveByProfileId(profileId);
        entitlements.ensureCanActivateLink(activeCount);

        LinkTitle title = LinkTitle.of(command.title());
        LinkUrl url = LinkUrl.of(command.targetUrl());
        ResolvedSource resolved = resolveSourceMetadata(command.sourceCode(), command.iconKey());
        int nextOrder = nextSortOrder(profileId);

        ProfileLink link = ProfileLink.create(
                profileId,
                title,
                command.subtitle(),
                url,
                resolved.iconUrl(),
                resolved.sourceCode(),
                resolved.iconKey(),
                nextOrder);
        linkRepository.save(link);
        return LinkView.fromDomain(link);
    }

    private ResolvedSource resolveSourceMetadata(Optional<String> rawCode, Optional<String> rawIconKey) {
        Optional<String> trimmedCode = rawCode.map(String::trim).filter(v -> !v.isEmpty());
        if (trimmedCode.isEmpty()) {
            return new ResolvedSource(Optional.empty(), rawIconKey, Optional.empty());
        }
        LinkSourceCode code = LinkSourceCode.of(trimmedCode.get());
        LinkSource source = linkSourceRepository
                .flatMap(repo -> repo.findByCode(code))
                .filter(LinkSource::active)
                .orElseThrow(() -> new InvalidLinkSourceException(
                        "Unsupported or inactive link source: " + code.value()));
        Optional<String> iconKey = rawIconKey.map(String::trim).filter(v -> !v.isEmpty())
                .or(() -> Optional.of(source.iconKey()));
        return new ResolvedSource(Optional.of(source.code().value()), iconKey, source.iconUrl());
    }

    private int nextSortOrder(ProfileId profileId) {
        return linkRepository.findByProfileId(profileId).stream()
                .mapToInt(ProfileLink::sortOrder)
                .max()
                .orElse(-1) + 1;
    }

    private record ResolvedSource(
            Optional<String> sourceCode,
            Optional<String> iconKey,
            Optional<String> iconUrl) {
    }
}
