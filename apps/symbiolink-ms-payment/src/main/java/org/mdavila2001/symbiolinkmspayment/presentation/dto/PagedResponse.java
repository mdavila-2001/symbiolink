package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import java.util.List;
import java.util.function.Function;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;

public record PagedResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages) {

    public static <S, T> PagedResponse<T> from(PagedResult<S> result, Function<S, T> mapper) {
        return new PagedResponse<>(
                result.items().stream().map(mapper).toList(),
                result.page(),
                result.size(),
                result.totalElements(),
                result.totalPages());
    }
}
