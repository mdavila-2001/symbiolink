import { randomUUID } from 'node:crypto';
import { FALLBACK_TEMPLATE_ID } from './template-id.model.js';

export type TemplateIntegrationEventType =
  | 'template.policy.changed'
  | 'template.deactivated';

export interface TemplatePolicyChangedPayload {
  readonly templateId: string;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
}

export interface TemplateDeactivatedPayload {
  readonly templateId: string;
  readonly fallbackThemeId: string;
  readonly version: number;
}

export type TemplateOutboxPayload =
  | TemplatePolicyChangedPayload
  | TemplateDeactivatedPayload;

export interface OutboxEventProps {
  readonly eventId: string;
  readonly eventType: TemplateIntegrationEventType;
  readonly aggregateId: string;
  readonly payload: TemplateOutboxPayload;
  readonly createdAt: Date;
  readonly publishedAt?: Date;
}

export class OutboxEvent {
  public readonly eventId: string;
  public readonly eventType: TemplateIntegrationEventType;
  public readonly aggregateId: string;
  public readonly payload: TemplateOutboxPayload;
  public readonly createdAt: Date;
  public readonly publishedAt?: Date;

  private constructor(props: OutboxEventProps) {
    this.eventId = props.eventId;
    this.eventType = props.eventType;
    this.aggregateId = props.aggregateId;
    this.payload = props.payload;
    this.createdAt = props.createdAt;
    this.publishedAt = props.publishedAt;
  }

  public static createPolicyChanged(
    payload: TemplatePolicyChangedPayload,
    occurredAt: Date = new Date(),
  ): OutboxEvent {
    return new OutboxEvent({
      eventId: randomUUID(),
      eventType: 'template.policy.changed',
      aggregateId: payload.templateId,
      payload: Object.freeze({ ...payload }),
      createdAt: occurredAt,
    });
  }

  public static createDeactivated(
    templateId: string,
    version: number,
    occurredAt: Date = new Date(),
  ): OutboxEvent {
    return new OutboxEvent({
      eventId: randomUUID(),
      eventType: 'template.deactivated',
      aggregateId: templateId,
      payload: Object.freeze({
        templateId,
        fallbackThemeId: FALLBACK_TEMPLATE_ID,
        // Permite al consumidor ordenar este evento frente a `template.policy.changed`.
        version,
      }),
      createdAt: occurredAt,
    });
  }

  public static rehydrate(props: OutboxEventProps): OutboxEvent {
    return new OutboxEvent(props);
  }
}
