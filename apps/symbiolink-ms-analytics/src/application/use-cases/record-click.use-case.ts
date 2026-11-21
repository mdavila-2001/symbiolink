import { normalizeTargetType } from '../../domain/models/analytics.model.js';
import type {
  AnalyticsRepository,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';
import type { LinkClickInput } from '../dto/analytics.dto.js';

export class RecordClickUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(input: LinkClickInput, session?: TransactionSession): Promise<void> {
    await this.repository.persistClick(
      { ...input, targetType: normalizeTargetType(input.targetType) },
      session,
    );
  }
}
