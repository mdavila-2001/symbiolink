package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.BlockView;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.CreateContentBlockUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ManageContentBlocksUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.GatewayIdentityFilter;
import org.mdavila2001.symbiolinkmsprofile.presentation.handler.GlobalExceptionHandler;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class ProfileBlockControllerTest {

    private static final String ACCOUNT_HEADER = "X-Account-Id";
    private static final String BLOCKS_BASE = "/api/v1/profiles/";
    private static final String BLOCKS_SUFFIX = "/blocks";

    private CreateContentBlockUseCase createContentBlockUseCase;
    private ManageContentBlocksUseCase manageContentBlocksUseCase;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        createContentBlockUseCase = mock(CreateContentBlockUseCase.class);
        manageContentBlocksUseCase = mock(ManageContentBlocksUseCase.class);
        ProfileBlockController controller = new ProfileBlockController(
                createContentBlockUseCase, manageContentBlocksUseCase);
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .addFilters(new GatewayIdentityFilter())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void supportsListCreateUpdateReorderAndDeleteRoutesAndMaps422Validation() throws Exception {
        UUID accountId = UUID.randomUUID();
        UUID profileId = UUID.randomUUID();
        UUID blockId = UUID.randomUUID();
        String basePath = BLOCKS_BASE + profileId + BLOCKS_SUFFIX;
        BlockView view = new BlockView(
                blockId, profileId, null, "HEADER", 0, true, "{\"heading\":\"Intro\"}");

        when(createContentBlockUseCase.execute(any())).thenReturn(view);
        when(manageContentBlocksUseCase.list(accountId, profileId)).thenReturn(List.of(view));
        when(manageContentBlocksUseCase.update(any())).thenReturn(view);
        when(manageContentBlocksUseCase.reorder(any())).thenReturn(List.of(view));

        mockMvc.perform(post(basePath)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"HEADER\",\"sortOrder\":0,\"configuration\":\"{\\\"heading\\\":\\\"Intro\\\"}\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION, basePath + "/" + blockId))
                .andExpect(jsonPath("$.type").value("HEADER"));

        mockMvc.perform(get(basePath).header(ACCOUNT_HEADER, accountId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(blockId.toString()));

        mockMvc.perform(patch(basePath + "/" + blockId)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(blockId.toString()));

        mockMvc.perform(put(basePath + "/reorder")
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockIds\":[\"" + blockId + "\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].sortOrder").value(0));

        mockMvc.perform(delete(basePath + "/" + blockId).header(ACCOUNT_HEADER, accountId.toString()))
                .andExpect(status().isNoContent());
        verify(manageContentBlocksUseCase).delete(accountId, profileId, blockId);

        when(createContentBlockUseCase.execute(any()))
                .thenThrow(new InvalidBlockException("HEADER block requires a non-blank heading"));

        mockMvc.perform(post(basePath)
                        .header(ACCOUNT_HEADER, accountId.toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"HEADER\",\"sortOrder\":0,\"configuration\":\"{}\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }
}
