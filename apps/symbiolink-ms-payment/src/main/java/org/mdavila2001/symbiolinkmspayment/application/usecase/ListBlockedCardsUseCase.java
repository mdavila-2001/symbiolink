package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.application.dto.BlockedCardView;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.springframework.transaction.annotation.Transactional;

public class ListBlockedCardsUseCase {

    private static final int DEFAULT_PAGE = 0;
    private static final int MAX_SIZE = 100;

    private final BlockedCardRepository blockedCardRepository;

    public ListBlockedCardsUseCase(BlockedCardRepository blockedCardRepository) {
        this.blockedCardRepository = blockedCardRepository;
    }

    @Transactional(readOnly = true)
    public PagedResult<BlockedCardView> execute(
            Optional<BlockedCardStatus> status,
            Optional<String> last4,
            int page,
            int size) {
        int safePage = Math.max(DEFAULT_PAGE, page);
        int safeSize = Math.clamp(size, 1, MAX_SIZE);
        Optional<String> cleanLast4 = last4.map(String::trim).filter(v -> !v.isEmpty());
        var result = blockedCardRepository.findAllFiltered(status, cleanLast4, safePage, safeSize);
        return new PagedResult<>(
                result.items().stream().map(BlockedCardView::from).toList(),
                result.page(),
                result.size(),
                result.totalElements(),
                result.totalPages());
    }
}
