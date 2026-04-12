import type { Hash } from "viem";

export const TEST_PRIVATE_JWK = {
  kty: "EC",
  x: "1PHLVInY6ogWI3d9KGlVPBYMXyRaDEHgO0kF-nNl5Iw",
  y: "Xqah4nNDO8VB0vbVxdFPqv2yuTgWHAaf_mlQWp52kis",
  crv: "secp256k1",
  d: "0ifYSmMtelvgx1h67k9zcUUyGSlEFeUWCcOaEJIzGBA",
} as const;

export const TEST_PUBLIC_KEY_DER_HEX =
  "3056301006072a8648ce3d020106052b8104000a03420004d4f1cb5489d8ea881623777d2869553c160c5f245a0c41e03b4905fa7365e48c5ea6a1e273433bc541d2f6d5c5d14faafdb2b938161c069ffe69505a9e76922b";

export const TEST_PUBLIC_KEY_HEX =
  "0x04d4f1cb5489d8ea881623777d2869553c160c5f245a0c41e03b4905fa7365e48c5ea6a1e273433bc541d2f6d5c5d14faafdb2b938161c069ffe69505a9e76922b" as const;

export const TEST_ADDRESS =
  "0xBeC47edB1b5FDBAA189fc0fb45a37DF6eBA5F117" as const;

export const TEST_SIGNATURE_DER_HEX =
  "3046022100913e8749478504de6419044af7d47675570c94d2c05b3625cbb9f4559b2f792f022100ed7bb70b884a861bd5430c09ecb26a1ea06b28ff85c8c0d0d13435374eece966";

const DER_SIGNATURES_BY_HASH = new Map<Hash, string>([
  [
    "0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432",
    "304502202fbe2dc774a2f0a64ace8b7e8c716897d8cc2293b489b0d982695d8aa51ef93402210096e987ec57330f9fad0fb9d547a8c3473f475f6bc585a1fda9ba5870747df755",
  ],
  [
    "0x60e13900e445df1df2e25cfb1767e6f3e275b9ded8b3740a94cb09a1d056dc1c",
    "3044022074d390dfd6df49741990ef5a34711d753d3c6f20ce7bc548be1542ffccfad6ea02203e538188a5338f01722882fedfee434e21226fad6de99874ff3ed709f8b4e135",
  ],
  [
    "0xa3bd46753dd07fa039b3fb4e68ce414e821626195c180c98c2b189432b6d94b4",
    "30450221008d344448c0549da14a6533809d44e9a5c2b1486231080d6693bb37962ee565ee02205c8728f47ebb7ac95853265959d7b07c6fa67adbf160b3a8bd573b958d069ab1",
  ],
  [
    "0x706ad55a58b781849cb29e719fe8a944966bb21d72b0d28a8a0f8c6cad806116",
    "30450220063444fee28bc023de122cdc9a3e43bfa0910f21538d74675d341f22e6b40647022100f6fc83c3119db99b936c7f5299e107997edb64341c431471ad4d0c07297056c0",
  ],
]);

export function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(normalized.length / 2);

  for (let index = 0; index < normalized.length; index += 2) {
    bytes[index / 2] = Number.parseInt(normalized.slice(index, index + 2), 16);
  }

  return bytes;
}

export function signDigestDer(hash: Hash): Uint8Array {
  const der = DER_SIGNATURES_BY_HASH.get(hash);
  if (!der) {
    throw new Error(`missing DER signature fixture for hash ${hash}`);
  }

  return hexToBytes(der);
}
