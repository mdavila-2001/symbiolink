package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.util.List;

public record PagedResult<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages) {}
