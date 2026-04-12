export class KmsViemAccountError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ParseDerError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}

export class PublicKeyParseError extends KmsViemAccountError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

export class SignatureParseError extends KmsViemAccountError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

export class UnsupportedKeyError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}

export class AwsKmsError extends KmsViemAccountError {
  constructor(
    operation: "GetPublicKey" | "Sign",
    message: string,
    options?: ErrorOptions,
  ) {
    super(`${operation} failed: ${message}`, options);
  }
}

export class InvalidSignatureError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}
