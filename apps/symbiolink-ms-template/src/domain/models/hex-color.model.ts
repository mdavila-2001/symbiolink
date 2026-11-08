import { InvalidHexColorException } from '../exceptions/template-domain.exception.js';

const HEX_COLOR_PATTERN = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;

export class HexColor {
  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  public static create(raw: string): HexColor {
    const trimmed = raw.trim();
    if (!HEX_COLOR_PATTERN.test(trimmed)) {
      throw new InvalidHexColorException(raw);
    }
    return new HexColor(trimmed.toUpperCase());
  }

  public static normalize(raw: string): string {
    return HexColor.create(raw).value;
  }
}
