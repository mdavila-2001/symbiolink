package org.mdavila2001.symbiolinkmspayment.support;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;

public final class InMemoryBlockedCardRepository implements BlockedCardRepository {

    private final Map<UUID, BlockedCard> store = new LinkedHashMap<>();

    @Override
    public Optional<BlockedCard> findByFingerprintForUpdate(String fingerprint) {
        return store.values().stream()
                .filter(card -> card.cardFingerprint().equals(fingerprint))
                .findFirst();
    }

    @Override
    public Optional<BlockedCard> findByIdForUpdate(UUID id) {
        return Optional.ofNullable(store.get(id));
    }

    @Override
    public PagedResult<BlockedCard> findAllFiltered(
            Optional<BlockedCardStatus> status,
            Optional<String> last4,
            int page,
            int size) {
        List<BlockedCard> filtered = store.values().stream()
                .filter(card -> status.isEmpty() || card.status() == status.get())
                .filter(card -> last4.isEmpty() || card.cardLast4().equals(last4.get()))
                .sorted(Comparator.comparing(BlockedCard::updatedAt).reversed())
                .toList();
        int from = Math.min(page * size, filtered.size());
        int to = Math.min(from + size, filtered.size());
        int totalPages = size == 0 ? 0 : (int) Math.ceil((double) filtered.size() / size);
        return new PagedResult<>(filtered.subList(from, to), page, size, filtered.size(), totalPages);
    }

    @Override
    public BlockedCard save(BlockedCard card) {
        store.put(card.id(), card);
        return card;
    }

    public List<BlockedCard> all() {
        return List.copyOf(store.values());
    }
}
