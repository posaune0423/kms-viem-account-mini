export type Asn1ReaderCursor = {
  bytes: Uint8Array;
  offset: number;
};

export type Asn1Element = {
  tag: number;
  value: Uint8Array;
  start: number;
  end: number;
};

export type Asn1BitString = {
  unusedBits: number;
  bytes: Uint8Array;
};
