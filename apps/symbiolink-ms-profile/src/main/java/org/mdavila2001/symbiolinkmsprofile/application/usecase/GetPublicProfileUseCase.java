package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.PublicProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileDomainException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GetPublicProfileUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final PublicProfileSupplementReader supplementReader;

    @Autowired
    public GetPublicProfileUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            PublicProfileSupplementReader supplementReader) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.supplementReader = supplementReader;
    }

    public GetPublicProfileUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            GetSocialLinksUseCase getSocialLinksUseCase) {
        this(profileRepository, linkRepository, new PublicProfileSupplementReader(getSocialLinksUseCase));
    }

    @Transactional(readOnly = true)
    public PublicProfileView execute(String rawUsername) {
        Username username = Username.of(rawUsername);
        Profile profile = profileRepository.findByUsername(username)
                .orElseThrow(() -> new ProfileNotFoundException(rawUsername));

        if (profile.status() == ProfileStatus.SUSPENDED) {
            throw new ProfileSuspendedException(rawUsername);
        }
        if (profile.status() != ProfileStatus.ACTIVE) {
            throw new ProfileNotFoundException(rawUsername);
        }

        return assemblePublicView(profile, username);
    }

    private PublicProfileView assemblePublicView(Profile profile, Username username) {
        Instant now = Instant.now();
        List<LinkView> links = linkRepository.findActiveByProfileId(profile.id()).stream()
                .filter(link -> link.isVisibleAt(now))
                .map(LinkView::fromDomain)
                .toList();
        List<SocialLinkView> socialLinks = supplementReader.readSocialLinks(profile.id());
        List<BlockView> blocks = supplementReader.readPublicBlocks(profile.id());
        var customTemplate = supplementReader.readActiveCustomTemplate(profile);

        return new PublicProfileView(
                profile.id().value(),
                username.value(),
                profile.displayName().value(),
                profile.bio().orElse(""),
                profile.avatarUrl().orElse(""),
                profile.themeId(),
                profile.isHideBranding(),
                links,
                socialLinks,
                blocks,
                customTemplate.map(PublicProfileSupplementReader.ActiveCustomTemplateTokens::id).orElse(null),
                customTemplate.map(PublicProfileSupplementReader.ActiveCustomTemplateTokens::tokens).orElse(null));
    }

    public static class ProfileNotFoundException extends ProfileDomainException {
        public ProfileNotFoundException(String username) {
            super("Perfil @" + username + " no encontrado o no activo");
        }
    }

    public static class ProfileSuspendedException extends ProfileDomainException {
        public ProfileSuspendedException(String username) {
            super("Perfil @" + username + " no encontrado o no activo");
        }
    }
}
