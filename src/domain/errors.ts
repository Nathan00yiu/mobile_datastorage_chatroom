/** Base class for domain-level invariant violations. */
export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export class MaxDepthExceededError extends DomainError {
  constructor(message = 'Rooms cannot be nested deeper than 3 levels.') {
    super('MAX_DEPTH_EXCEEDED', message);
  }
}

export class CycleDetectedError extends DomainError {
  constructor(message = 'Cannot move a room into itself or one of its descendants.') {
    super('CYCLE_DETECTED', message);
  }
}

export class EntityNotFoundError extends DomainError {
  constructor(entity: string, id: string) {
    super('NOT_FOUND', `${entity} with id "${id}" was not found.`);
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}
