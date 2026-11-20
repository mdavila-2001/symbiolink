package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.ContainerContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class CreateContentBlockUseCaseTest {

    private ProfileRepository profileRepository;
    private ContentBlockRepository blockRepository;
    private CreateContentBlockUseCase useCase;

    private UUID accountIdRaw;
    private UUID profileIdRaw;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        blockRepository = mock(ContentBlockRepository.class);
        useCase = new CreateContentBlockUseCase(profileRepository, blockRepository, new ObjectMapper());

        accountIdRaw = UUID.randomUUID();
        profileIdRaw = UUID.randomUUID();
        AccountId accountId = new AccountId(accountIdRaw);
        profileId = new ProfileId(profileIdRaw);
        Profile profile = Profile.restore(profileId, accountId, new DisplayName("Alice"));

        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(blockRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void rejectsForeignParentBlockIdWith403() {
        UUID foreignParentRaw = UUID.randomUUID();
        BlockId foreignParentId = new BlockId(foreignParentRaw);
        ProfileId otherProfileId = ProfileId.newId();
        when(blockRepository.findById(foreignParentId)).thenReturn(Optional.of(
                new ContainerContentBlock(foreignParentId, otherProfileId, Optional.empty(), 0, true, "{}")));

        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.of(foreignParentRaw), "HEADER", 0, "{}");

        assertThatThrownBy(() -> useCase.execute(cmd))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void rejectsNonExistentParentBlockIdWith403() {
        UUID missingParentRaw = UUID.randomUUID();
        when(blockRepository.findById(new BlockId(missingParentRaw))).thenReturn(Optional.empty());

        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.of(missingParentRaw), "HEADER", 0, "{}");

        assertThatThrownBy(() -> useCase.execute(cmd))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void rejectsNonContainerParentBlockWithValidationError() {
        UUID leafParentRaw = UUID.randomUUID();
        BlockId leafParentId = new BlockId(leafParentRaw);
        when(blockRepository.findById(leafParentId)).thenReturn(Optional.of(
                new LeafContentBlock(leafParentId, profileId, Optional.empty(), BlockType.HEADER, 0, true, "{}")));

        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.of(leafParentRaw), "LINK", 0, "{}");

        assertThatThrownBy(() -> useCase.execute(cmd))
                .isInstanceOf(InvalidBlockException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void rejectsUnknownBlockTypeWithInvalidBlockException() {
        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.empty(), "NOT_A_TYPE", 0, "{}");

        assertThatThrownBy(() -> useCase.execute(cmd))
                .isInstanceOf(InvalidBlockException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void rejectsMalformedOrNonObjectJsonConfiguration() {
        CreateBlockCommand malformed = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.empty(), "HEADER", 0, "{not-json");
        CreateBlockCommand arrayJson = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.empty(), "HEADER", 0, "[1,2,3]");

        assertThatThrownBy(() -> useCase.execute(malformed))
                .isInstanceOf(InvalidBlockException.class);
        assertThatThrownBy(() -> useCase.execute(arrayJson))
                .isInstanceOf(InvalidBlockException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void createsLeafInsideOwnedContainerAndReturnsBlockView() {
        UUID parentRaw = UUID.randomUUID();
        BlockId parentId = new BlockId(parentRaw);
        when(blockRepository.findById(parentId)).thenReturn(Optional.of(
                new ContainerContentBlock(parentId, profileId, Optional.empty(), 0, true, "{}")));

        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw,
                profileIdRaw,
                Optional.of(parentRaw),
                "HEADER",
                1,
                "{\"text\":\"Welcome\"}");

        BlockView view = useCase.execute(cmd);

        assertThat(view.id()).isNotNull();
        assertThat(view.profileId()).isEqualTo(profileIdRaw);
        assertThat(view.parentBlockId()).isEqualTo(parentRaw);
        assertThat(view.type()).isEqualTo("HEADER");
        assertThat(view.configuration()).isEqualTo("{\"text\":\"Welcome\"}");
    }

    @Test
    void enforcesCustomContentBlockQuotaOfTwenty() {
        java.util.List<org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock> full =
                java.util.stream.IntStream.range(0, CreateContentBlockUseCase.MAX_CUSTOM_BLOCKS)
                        .<org.mdavila2001.symbiolinkmsprofile.domain.composite.ContentBlock>mapToObj(i -> new LeafContentBlock(
                                BlockId.newId(), profileId, Optional.empty(), BlockType.HEADER, i, true,
                                "{\"heading\":\"H" + i + "\"}"))
                        .toList();
        when(blockRepository.findByProfileId(profileId)).thenReturn(full);

        CreateBlockCommand cmd = new CreateBlockCommand(
                accountIdRaw, profileIdRaw, Optional.empty(), "HEADER", 20, "{\"heading\":\"Overflow\"}");

        assertThatThrownBy(() -> useCase.execute(cmd))
                .isInstanceOf(InvalidBlockException.class);
        verify(blockRepository, never()).save(any());
    }
}
