export class TreasuryDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "TreasuryDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
