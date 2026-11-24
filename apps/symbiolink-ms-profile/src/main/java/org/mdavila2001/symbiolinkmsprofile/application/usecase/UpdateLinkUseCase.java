package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateLinkUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final Optional<LinkSourceRepository> linkSourceRepository;

    @Autowired
    public UpdateLinkUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            LinkSourceRepository linkSourceRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.linkSourceRepository = Optional.of(linkSourceRepository);
    }

    public UpdateLinkUseCase(ProfileRepository profileRepository, LinkRepository linkRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.linkSourceRepository = Optional.empty();
    }

    @Transactional
    public LinkView execute(UpdateLinkCommand command) {
        Profile profile = requireOwnedProfile(command);
        ProfileLink link = requireOwnedLink(command, profile.id());

        LinkTitle newTitle = command.title().map(LinkTitle::of).orElse(link.title());
        Optional<String> newSubtitle = command.subtitle().isPresent()
                ? command.subtitle()
                : link.subtitle();
        LinkUrl newUrl = command.targetUrl().map(LinkUrl::of).orElse(link.url());
        link.update(newTitle, newSubtitle, newUrl);
        applySourceUpdate(link, command);

        linkRepository.save(link);
        return LinkView.fromDomain(link);
    }

    private void applySourceUpdate(ProfileLink link, UpdateLinkCommand command) {
        if (command.sourceCode().isPresent()) {
            String raw = command.sourceCode().get().trim();
            if (raw.isEmpty()) {
                link.updateSourceMetadata(Optional.empty(), Optional.empty(), Optional.empty());
                return;
            }
            LinkSourceCode code = LinkSourceCode.of(raw);
            LinkSource source = linkSourceRepository
                    .flatMap(repo -> repo.findByCode(code))
                    .filter(LinkSource::active)
                    .orElseThrow(() -> new InvalidLinkSourceException(
                            "Unsupported or inactive link source: " + code.value()));
            Optional<String> iconKey = command.iconKey().map(String::trim).filter(v -> !v.isEmpty())
                    .or(() -> Optional.of(source.iconKey()));
            link.updateSourceMetadata(Optional.of(source.code().value()), iconKey, source.iconUrl());
            return;
        }
        if (command.iconKey().isPresent()) {
            link.updateSourceMetadata(link.sourceCode(), command.iconKey(), link.iconUrl());
        }
    }

    private Profile requireOwnedProfile(UpdateLinkCommand command) {
        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }
        return profile;
    }

    private ProfileLink requireOwnedLink(UpdateLinkCommand command, ProfileId profileId) {
        LinkId linkId = new LinkId(command.linkId());
        ProfileLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));
        if (!link.profileId().equals(profileId)) {
            throw new ProfileAccessDeniedException(command.accountId(), command.profileId());
        }
        return link;
    }
}
