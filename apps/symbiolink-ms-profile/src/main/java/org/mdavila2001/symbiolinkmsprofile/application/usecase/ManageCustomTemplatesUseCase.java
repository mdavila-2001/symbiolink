package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CustomTemplateView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateCustomTemplateCommand;
import org.mdavila2001.symbiolinkmsprofile.application.port.CustomTemplateTokensCodec;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CustomTemplateNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ManageCustomTemplatesUseCase {

    private static final int MAX_BASE_TEMPLATE_ID_LENGTH = 64;

    private final CustomTemplateRepository customTemplateRepository;
    private final EntitlementsRepository entitlementsRepository;
    private final ProfileRepository profileRepository;
    private final CustomTemplateTokensCodec tokensCodec;
    private final TemplatePolicyRepository templatePolicyRepository;

    public ManageCustomTemplatesUseCase(
            CustomTemplateRepository customTemplateRepository,
            EntitlementsRepository entitlementsRepository,
            ProfileRepository profileRepository,
            CustomTemplateTokensCodec tokensCodec,
            TemplatePolicyRepository templatePolicyRepository) {
        this.customTemplateRepository = Objects.requireNonNull(customTemplateRepository);
        this.entitlementsRepository = Objects.requireNonNull(entitlementsRepository);
        this.profileRepository = Objects.requireNonNull(profileRepository);
        this.tokensCodec = Objects.requireNonNull(tokensCodec);
        this.templatePolicyRepository = Objects.requireNonNull(templatePolicyRepository);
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

        ensureBaseTemplateAllowed(entitlements, command.baseTemplateId());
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

        ensureBaseTemplateAllowed(entitlements, command.baseTemplateId());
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

    /** The base theme is copied into the profile on assign, so it must pass the same rules as a direct selection. */
    private void ensureBaseTemplateAllowed(Entitlements entitlements, String rawBaseTemplateId) {
        String baseTemplateId = rawBaseTemplateId == null || rawBaseTemplateId.isBlank()
                ? Profile.DEFAULT_THEME_ID
                : rawBaseTemplateId.trim().toLowerCase(Locale.ROOT);
        if (baseTemplateId.length() > MAX_BASE_TEMPLATE_ID_LENGTH) {
            throw new InvalidCustomTemplateException("Base template id is too long.");
        }
        TemplatePolicy policy = Profile.DEFAULT_THEME_ID.equals(baseTemplateId)
                ? TemplatePolicy.defaultFallback()
                : templatePolicyRepository.findByThemeId(baseTemplateId)
                        .orElseThrow(() -> new InvalidCustomTemplateException(
                                "Unknown base template: " + baseTemplateId));
        if (!policy.active()) {
            throw new InvalidCustomTemplateException("Base template is inactive: " + baseTemplateId);
        }
        entitlements.ensureCanUseCatalogTemplate(baseTemplateId, policy);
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
