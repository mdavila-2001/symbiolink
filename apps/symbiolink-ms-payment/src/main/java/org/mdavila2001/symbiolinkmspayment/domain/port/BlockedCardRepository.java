package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;

public interface BlockedCardRepository {

    Optional<BlockedCard> findByFingerprintForUpdate(String fingerprint);

    Optional<BlockedCard> findByIdForUpdate(UUID id);

    PagedResult<BlockedCard> findAllFiltered(
            Optional<BlockedCardStatus> status,
            Optional<String> last4,
            int page,
            int size);

    BlockedCard save(BlockedCard card);
}
