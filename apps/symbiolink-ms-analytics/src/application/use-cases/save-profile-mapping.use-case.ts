import type {
  AnalyticsRepository,
  TransactionSession,
} from '../../domain/ports/analytics-repository.port.js';
import type { ProfileMappingInput } from '../dto/analytics.dto.js';

export class SaveProfileMappingUseCase {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async execute(input: ProfileMappingInput, session?: TransactionSession): Promise<void> {
    await this.repository.saveProfileMapping(input, session);
  }
}
