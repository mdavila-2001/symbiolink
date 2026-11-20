package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ReorderBlocksCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateBlockCommand;
import org.mdavila2001.symbiolinkmsprofile.application.validation.ContentBlockConfigValidator;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockId;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.BlockType;
import org.mdavila2001.symbiolinkmsprofile.domain.composite.LeafContentBlock;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ContentBlockRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class ManageContentBlocksUseCaseTest {

    private ProfileRepository profileRepository;
    private ContentBlockRepository blockRepository;
    private ManageContentBlocksUseCase useCase;

    private UUID accountRaw;
    private UUID profileRaw;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        blockRepository = mock(ContentBlockRepository.class);
        useCase = new ManageContentBlocksUseCase(
                profileRepository,
                blockRepository,
                new ContentBlockConfigValidator(new ObjectMapper()));

        accountRaw = UUID.randomUUID();
        profileRaw = UUID.randomUUID();
        AccountId accountId = new AccountId(accountRaw);
        profileId = new ProfileId(profileRaw);
        Profile owned = Profile.restore(profileId, accountId, new DisplayName("Alice"));

        when(profileRepository.findByIdAndAccountId(profileId, accountId)).thenReturn(Optional.of(owned));
        when(blockRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void listsOnlyCustomBlocksOrderedBySortOrderAndUpdatesDeleteReordersCleanly() {
        BlockId headerId = BlockId.newId();
        BlockId contactId = BlockId.newId();
        LeafContentBlock header = new LeafContentBlock(
                headerId, profileId, Optional.empty(), BlockType.HEADER, 1, true, "{\"heading\":\"Intro\"}");
        LeafContentBlock contact = new LeafContentBlock(
                contactId, profileId, Optional.empty(), BlockType.CONTACT, 0, true,
                "{\"label\":\"Email\",\"email\":\"hi@symbiolink.io\"}");
        LeafContentBlock socials = new LeafContentBlock(
                BlockId.newId(), profileId, Optional.empty(), BlockType.SOCIALS_GROUP, 0, true, "[]");

        when(blockRepository.findByProfileId(profileId)).thenReturn(List.of(header, contact, socials));
        when(blockRepository.findById(headerId)).thenReturn(Optional.of(header));

        List<BlockView> listed = useCase.list(accountRaw, profileRaw);
        assertThat(listed).extracting(BlockView::id).containsExactly(contactId.value(), headerId.value());

        BlockView updated = useCase.update(new UpdateBlockCommand(
                accountRaw, profileRaw, headerId.value(),
                Optional.of("{\"heading\":\"Updated Intro\"}"), Optional.of(false), Optional.of(2)));
        assertThat(updated.active()).isFalse();
        assertThat(updated.sortOrder()).isEqualTo(2);
        assertThat(updated.configuration()).contains("Updated Intro");

        List<BlockView> reordered = useCase.reorder(new ReorderBlocksCommand(
                accountRaw, profileRaw, List.of(headerId.value(), contactId.value())));
        assertThat(reordered).extracting(BlockView::id).containsExactly(headerId.value(), contactId.value());
        assertThat(reordered).extracting(BlockView::sortOrder).containsExactly(0, 1);

        useCase.delete(accountRaw, profileRaw, headerId.value());
        verify(blockRepository).delete(headerId);
    }

    @Test
    void rejectsForeignBlocksAndInvalidReorderLists() {
        BlockId ownBlockId = BlockId.newId();
        BlockId foreignBlockId = BlockId.newId();
        LeafContentBlock own = new LeafContentBlock(
                ownBlockId, profileId, Optional.empty(), BlockType.HEADER, 0, true, "{\"heading\":\"Mine\"}");
        LeafContentBlock foreign = new LeafContentBlock(
                foreignBlockId, ProfileId.newId(), Optional.empty(), BlockType.HEADER, 0, true, "{\"heading\":\"Theirs\"}");

        when(blockRepository.findByProfileId(profileId)).thenReturn(List.of(own));
        when(blockRepository.findById(foreignBlockId)).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> useCase.delete(accountRaw, profileRaw, foreignBlockId.value()))
                .isInstanceOf(ProfileAccessDeniedException.class);
        assertThatThrownBy(() -> useCase.reorder(
                new ReorderBlocksCommand(accountRaw, profileRaw, List.of(foreignBlockId.value()))))
                .isInstanceOf(ProfileAccessDeniedException.class);
        assertThatThrownBy(() -> useCase.reorder(
                new ReorderBlocksCommand(accountRaw, profileRaw, List.of(ownBlockId.value(), ownBlockId.value()))))
                .isInstanceOf(InvalidBlockException.class);

        verify(blockRepository, never()).delete(foreignBlockId);
    }
}
