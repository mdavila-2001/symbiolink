package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateLinkSourceCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.DuplicateLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.LinkSourceNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCategory;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkSourceRepository;

class LinkSourceManagementUseCasesTest {

    private LinkSourceRepository repository;
    private SearchLinkSourcesUseCase searchUseCase;
    private CreateLinkSourceUseCase createUseCase;
    private UpdateLinkSourceUseCase updateUseCase;
    private ListAdminLinkSourcesUseCase listAdminUseCase;

    @BeforeEach
    void setUp() {
        repository = mock(LinkSourceRepository.class);
        searchUseCase = new SearchLinkSourcesUseCase(repository);
        createUseCase = new CreateLinkSourceUseCase(repository);
        updateUseCase = new UpdateLinkSourceUseCase(repository);
        listAdminUseCase = new ListAdminLinkSourcesUseCase(repository);
    }

    @Test
    void searchesActiveSourcesByQueryAndCategory() {
        LinkSource portfolio = LinkSource.create(
                LinkSourceCode.of("portfolio"),
                "Portafolio",
                LinkSourceCategory.PORTFOLIO,
                "briefcase",
                Optional.empty(),
                "https://",
                "https://mi-portafolio.dev",
                Optional.of("#0F766E"),
                30,
                Instant.now());
        when(repository.searchActive("port", LinkSourceCategory.PORTFOLIO)).thenReturn(List.of(portfolio));

        List<LinkSourceView> results = searchUseCase.execute("port", "PORTFOLIO");

        assertThat(results).hasSize(1);
        assertThat(results.getFirst().code()).isEqualTo("portfolio");
        assertThat(results.getFirst().iconKey()).isEqualTo("briefcase");
    }

    @Test
    void rejectsDuplicateCodeOnCreateAndPersistsUniqueSource() {
        CreateLinkSourceCommand command = new CreateLinkSourceCommand(
                "substack",
                "Substack",
                "OTHER",
                "globe",
                Optional.empty(),
                "https://",
                "https://tu.substack.com",
                Optional.of("#FF6719"),
                170);
        when(repository.findByCode(LinkSourceCode.of("substack"))).thenReturn(Optional.empty());
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        LinkSourceView created = createUseCase.execute(command);

        assertThat(created.code()).isEqualTo("substack");
        verify(repository).save(any());

        when(repository.findByCode(LinkSourceCode.of("substack"))).thenReturn(Optional.of(mock(LinkSource.class)));
        assertThatThrownBy(() -> createUseCase.execute(command))
                .isInstanceOf(DuplicateLinkSourceException.class);
    }

    @Test
    void updatesExistingSourceAndRejectsMissingId() {
        UUID id = UUID.randomUUID();
        LinkSource existing = new LinkSource(
                id,
                LinkSourceCode.of("behance"),
                "Behance",
                LinkSourceCategory.DESIGN,
                "behance",
                Optional.empty(),
                "https://www.behance.net/",
                "https://www.behance.net/user",
                Optional.of("#1769FF"),
                true,
                50,
                Instant.now(),
                Instant.now());
        when(repository.findById(id)).thenReturn(Optional.of(existing));
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        LinkSourceView updated = updateUseCase.execute(new UpdateLinkSourceCommand(
                id,
                Optional.of("Behance Pro"),
                Optional.empty(),
                Optional.empty(),
                null,
                Optional.empty(),
                Optional.empty(),
                null,
                Optional.of(false),
                Optional.empty()));

        assertThat(updated.name()).isEqualTo("Behance Pro");
        assertThat(updated.active()).isFalse();

        when(repository.findAllOrdered()).thenReturn(List.of(existing));
        assertThat(listAdminUseCase.execute()).hasSize(1);

        UUID unknownId = UUID.randomUUID();
        when(repository.findById(unknownId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> updateUseCase.execute(new UpdateLinkSourceCommand(
                unknownId, Optional.empty(), Optional.empty(), Optional.empty(),
                null, Optional.empty(), Optional.empty(), null, Optional.empty(), Optional.empty())))
                .isInstanceOf(LinkSourceNotFoundException.class);
    }
}
