package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CustomTemplateView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.port.CustomTemplateTokensCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CustomTemplateNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ManageCustomTemplatesUseCase {

    private final CustomTemplateRepository customTemplateRepository;
    private final EntitlementsRepository entitlementsRepository;
    private final ProfileRepository profileRepository;
    private final CustomTemplateTokensCodec tokensCodec;

    public ManageCustomTemplatesUseCase(
            CustomTemplateRepository customTemplateRepository,
            EntitlementsRepository entitlementsRepository,
            ProfileRepository profileRepository,
            CustomTemplateTokensCodec tokensCodec) {
        this.customTemplateRepository = Objects.requireNonNull(customTemplateRepository);
        this.entitlementsRepository = Objects.requireNonNull(entitlementsRepository);
        this.profileRepository = Objects.requireNonNull(profileRepository);
        this.tokensCodec = Objects.requireNonNull(tokensCodec);
    }

    @Transactional(readOnly = true)
    public List<CustomTemplateView> listOwned(UUID accountIdRaw) {
        AccountId accountId = new AccountId(accountIdRaw);
        return customTemplateRepository.findByAccountIdOrderByUpdatedDesc(accountId).stream()
                .map(this::toView)
                .toList();
    }

    @Transactional
    public CustomTemplateView create(CreateCustomTemplateCommand command) {
        AccountId accountId = new AccountId(command.accountId());
        Entitlements entitlements = entitlementsRepository.findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);
        long activeCount = customTemplateRepository.countActiveByAccountId(accountId);
        entitlements.ensureCanCreateCustomTemplate(activeCount);

        String canonicalTokens = tokensCodec.canonicalizeAndValidate(command.tokens());
        CustomTemplate created = CustomTemplate.create(
                accountId,
                command.name(),
                command.baseTemplateId(),
                canonicalTokens,
                Instant.now());
        return toView(customTemplateRepository.save(created));
    }

    @Transactional
    public CustomTemplateView update(UpdateCustomTemplateCommand command) {
        AccountId accountId = new AccountId(command.accountId());
        CustomTemplateId templateId = new CustomTemplateId(command.customTemplateId());
        Entitlements entitlements = entitlementsRepository.findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);
        CustomTemplate existing = customTemplateRepository.findByIdAndAccountId(templateId, accountId)
                .orElseThrow(() -> new CustomTemplateNotFoundException(command.customTemplateId()));

        if (!existing.isActive()) {
            long activeCount = customTemplateRepository.countActiveByAccountId(accountId);
            entitlements.ensureCanCreateCustomTemplate(activeCount);
            existing.activate(Instant.now());
        } else if (entitlements.maxCustomTemplates() == 0) {
            entitlements.ensureCanCreateCustomTemplate(0);
        }

        String canonicalTokens = tokensCodec.canonicalizeAndValidate(command.tokens());
        existing.update(command.name(), command.baseTemplateId(), canonicalTokens, Instant.now());
        return toView(customTemplateRepository.save(existing));
    }

    @Transactional
    public void delete(UUID accountIdRaw, UUID customTemplateIdRaw) {
        AccountId accountId = new AccountId(accountIdRaw);
        CustomTemplateId templateId = new CustomTemplateId(customTemplateIdRaw);
        customTemplateRepository.findByIdAndAccountId(templateId, accountId)
                .orElseThrow(() -> new CustomTemplateNotFoundException(customTemplateIdRaw));
        detachFromOwnedProfiles(accountId, templateId);
        customTemplateRepository.deleteByIdAndAccountId(templateId, accountId);
    }

    private void detachFromOwnedProfiles(AccountId accountId, CustomTemplateId templateId) {
        for (Profile profile : profileRepository.findByAccountId(accountId)) {
            if (profile.customTemplateId().filter(templateId::equals).isPresent()) {
                profile.clearCustomTemplate();
                profileRepository.save(profile);
            }
        }
    }

    private CustomTemplateView toView(CustomTemplate template) {
        return new CustomTemplateView(
                template.id().value(),
                template.accountId().value(),
                template.name(),
                template.baseTemplateId(),
                tokensCodec.toMap(template.tokensJson()),
                template.isActive(),
                template.createdAt(),
                template.updatedAt());
    }
}
