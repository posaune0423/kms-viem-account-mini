/** Base error for all package-specific failures. */
export class KmsViemAccountError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** Thrown when the minimal DER reader encounters malformed ASN.1 input. */
export class ParseDerError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}

/** Thrown when the KMS public key payload is not a secp256k1 SPKI document. */
export class PublicKeyParseError extends KmsViemAccountError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

/** Thrown when the KMS signature payload is not the expected DER sequence. */
export class SignatureParseError extends KmsViemAccountError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

/** Thrown when the key returned by KMS is not usable for Ethereum signing. */
export class UnsupportedKeyError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}

/** Wraps AWS SDK failures from `GetPublicKey` or `Sign`. */
export class AwsKmsError extends KmsViemAccountError {
  constructor(
    operation: "GetPublicKey" | "Sign",
    message: string,
    options?: ErrorOptions,
  ) {
    super(`${operation} failed: ${message}`, options);
  }
}

/** Thrown when no recoverable Ethereum signature can be derived from KMS output. */
export class InvalidSignatureError extends KmsViemAccountError {
  constructor(message: string) {
    super(message);
  }
}
