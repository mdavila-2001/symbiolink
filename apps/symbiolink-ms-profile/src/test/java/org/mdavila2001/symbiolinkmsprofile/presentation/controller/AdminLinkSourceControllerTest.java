package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateLinkSourceUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ListAdminLinkSourcesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SearchLinkSourcesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.UpdateLinkSourceUseCase;
import org.mdavila2001.symbiolinkmsprofile.presentation.handler.GlobalExceptionHandler;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class AdminLinkSourceControllerTest {

    private SearchLinkSourcesUseCase searchUseCase;
    private ListAdminLinkSourcesUseCase listAdminUseCase;
    private CreateLinkSourceUseCase createUseCase;
    private UpdateLinkSourceUseCase updateUseCase;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        searchUseCase = mock(SearchLinkSourcesUseCase.class);
        listAdminUseCase = mock(ListAdminLinkSourcesUseCase.class);
        createUseCase = mock(CreateLinkSourceUseCase.class);
        updateUseCase = mock(UpdateLinkSourceUseCase.class);

        mockMvc = MockMvcBuilders.standaloneSetup(
                        new LinkSourceController(searchUseCase),
                        new AdminLinkSourceController(listAdminUseCase, createUseCase, updateUseCase))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void searchesPublicLinkSourcesAndManagesAdminCrudEndpoints() throws Exception {
        UUID sourceId = UUID.randomUUID();
        LinkSourceView portfolio = new LinkSourceView(
                sourceId,
                "portfolio",
                "Portafolio",
                "PORTFOLIO",
                "briefcase",
                null,
                "https://",
                "https://tu-portafolio.dev",
                "#0F766E",
                true,
                30,
                Instant.now(),
                Instant.now());

        when(searchUseCase.execute("port", "PORTFOLIO")).thenReturn(List.of(portfolio));
        when(listAdminUseCase.execute()).thenReturn(List.of(portfolio));
        when(createUseCase.execute(any())).thenReturn(portfolio);
        when(updateUseCase.execute(any())).thenReturn(portfolio);

        mockMvc.perform(get("/api/v1/link-sources").param("q", "port").param("category", "PORTFOLIO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").value("portfolio"))
                .andExpect(jsonPath("$[0].iconKey").value("briefcase"));

        mockMvc.perform(get("/api/v1/admin/link-sources"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Portafolio"));

        mockMvc.perform(post("/api/v1/admin/link-sources")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "portfolio",
                                  "name": "Portafolio",
                                  "category": "PORTFOLIO",
                                  "iconKey": "briefcase",
                                  "baseUrl": "https://",
                                  "urlPlaceholder": "https://tu-portafolio.dev",
                                  "brandColor": "#0F766E",
                                  "sortOrder": 30
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("portfolio"));

        mockMvc.perform(patch("/api/v1/admin/link-sources/" + sourceId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(sourceId.toString()));
    }
}
