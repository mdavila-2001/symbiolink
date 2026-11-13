package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderLinksCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkTitle;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkUrl;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class ReorderLinksUseCaseTest {

    private ProfileRepository profileRepository;
    private LinkRepository linkRepository;
    private ReorderLinksUseCase useCase;

    private UUID accountIdRaw;
    private UUID profileIdRaw;
    private ProfileId profileId;
    private ProfileLink link1;
    private ProfileLink link2;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        linkRepository = mock(LinkRepository.class);
        useCase = new ReorderLinksUseCase(profileRepository, linkRepository);

        accountIdRaw = UUID.randomUUID();
        profileIdRaw = UUID.randomUUID();
        AccountId accountId = new AccountId(accountIdRaw);
        profileId = new ProfileId(profileIdRaw);
        Profile profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));

        link1 = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("L1"), Optional.empty(), LinkUrl.of("https://1.example"), Optional.empty(), 0, true);
        link2 = new ProfileLink(
                LinkId.newId(), profileId, LinkTitle.of("L2"), Optional.empty(), LinkUrl.of("https://2.example"), Optional.empty(), 1, false);

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(linkRepository.findByProfileId(profileId)).thenReturn(List.of(link1, link2));
    }

    @Test
    void rejectsMissingLinkIdWithValidationErrorInsteadOfAccessDenied() {
        ReorderLinksCommand command = new ReorderLinksCommand(
                accountIdRaw,
                profileIdRaw,
                List.of(link1.id().value()));

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(InvalidLinkException.class);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void rejectsDuplicateLinkIdWithValidationErrorInsteadOfAccessDenied() {
        ReorderLinksCommand command = new ReorderLinksCommand(
                accountIdRaw,
                profileIdRaw,
                List.of(link1.id().value(), link1.id().value()));

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(InvalidLinkException.class);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void rejectsForeignLinkIdWithProfileAccessDenied() {
        ReorderLinksCommand command = new ReorderLinksCommand(
                accountIdRaw,
                profileIdRaw,
                List.of(link1.id().value(), link2.id().value(), UUID.randomUUID()));

        assertThatThrownBy(() -> useCase.execute(command))
                .isInstanceOf(ProfileAccessDeniedException.class);

        verify(linkRepository, never()).save(any());
    }

    @Test
    void reordersAllActiveAndInactiveLinksSuccessfully() {
        ReorderLinksCommand command = new ReorderLinksCommand(
                accountIdRaw,
                profileIdRaw,
                List.of(link2.id().value(), link1.id().value()));

        useCase.execute(command);

        assertThat(link2.sortOrder()).isZero();
        assertThat(link1.sortOrder()).isEqualTo(1);
        verify(linkRepository).save(link2);
        verify(linkRepository).save(link1);
    }

    @Test
    void rejectsNullOrEmptyLinkIdsListWithValidationError() {
        ReorderLinksCommand emptyCmd = new ReorderLinksCommand(accountIdRaw, profileIdRaw, List.of());
        ReorderLinksCommand nullCmd = new ReorderLinksCommand(accountIdRaw, profileIdRaw, null);

        assertThatThrownBy(() -> useCase.execute(emptyCmd))
                .isInstanceOf(InvalidLinkException.class);
        assertThatThrownBy(() -> useCase.execute(nullCmd))
                .isInstanceOf(InvalidLinkException.class);

        verify(linkRepository, never()).save(any());
    }
}
