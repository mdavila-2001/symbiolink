package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.PublicProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileDomainException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GetPublicProfileUseCase {

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final GetSocialLinksUseCase getSocialLinksUseCase;

    public GetPublicProfileUseCase(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            GetSocialLinksUseCase getSocialLinksUseCase) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.getSocialLinksUseCase = getSocialLinksUseCase;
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

        Instant now = Instant.now();
        List<LinkView> links = linkRepository.findActiveByProfileId(profile.id()).stream()
                .filter(link -> link.isVisibleAt(now))
                .map(LinkView::fromDomain)
                .toList();
        List<SocialLinkView> socialLinks = getSocialLinksUseCase.readForProfile(profile.id());

        return new PublicProfileView(
                profile.id().value(),
                username.value(),
                profile.displayName().value(),
                profile.bio().orElse(""),
                profile.avatarUrl().orElse(""),
                profile.themeId(),
                profile.isHideBranding(),
                links,
                socialLinks);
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
