import { build, emptyDir } from "https://jsr.io/@deno/dnt/0.42.3/mod.ts";

const version = Deno.args.find((arg) => arg !== "--")?.replace(/^v/, "");

if (!version) {
  throw new Error(
    "Expected a package version argument, for example: deno run -A scripts/build_npm.ts 0.1.0",
  );
}

await emptyDir("./npm");

await build({
  entryPoints: ["./src/mod.ts"],
  outDir: "./npm",
  shims: {},
  // CI already validates source via Deno; skip dnt's extra typecheck to avoid
  // generated polyfill diagnostics blocking npm packaging.
  typeCheck: false,
  test: false,
  compilerOptions: {
    target: "ES2022",
    lib: ["ES2022", "DOM"],
  },
  package: {
    name: "kms-viem-account-mini",
    version,
    description:
      "Minimal AWS KMS-backed viem account for EVM signing in Deno and npm environments.",
    author: "posaune0423",
    license: "MIT",
    sideEffects: false,
    keywords: [
      "aws",
      "aws-kms",
      "deno",
      "ethereum",
      "evm",
      "kms",
      "secp256k1",
      "viem",
      "web3",
    ],
    repository: {
      type: "git",
      url: "git+https://github.com/posaune0423/kms-viem-account-mini.git",
    },
    bugs: {
      url: "https://github.com/posaune0423/kms-viem-account-mini/issues",
    },
    homepage: "https://github.com/posaune0423/kms-viem-account-mini#readme",
  },
  postBuild() {
    Deno.copyFileSync("README.md", "npm/README.md");

    try {
      Deno.copyFileSync("LICENSE", "npm/LICENSE");
    } catch (error) {
      if (error instanceof Deno.errors.NotFound) {
        return;
      }

      throw error;
    }
  },
});
