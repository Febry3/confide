import fs from "node:fs";
import path from "node:path";

function decimalToBytes32(value) {
  let n = BigInt(value);
  if (n < 0n) throw new Error("negative field element");
  const out = Buffer.alloc(32);
  for (let i = 31; i >= 0; i -= 1) {
    out[i] = Number(n & 0xffn);
    n >>= 8n;
  }
  if (n !== 0n) throw new Error("field element exceeds 32 bytes");
  return out;
}

function g1(coords) {
  return Buffer.concat([decimalToBytes32(coords[0]), decimalToBytes32(coords[1])]);
}

function g2(coords) {
  const [x, y] = coords;
  // Soroban expects high-degree component first: c1 | c0.
  return Buffer.concat([
    decimalToBytes32(x[1]),
    decimalToBytes32(x[0]),
    decimalToBytes32(y[1]),
    decimalToBytes32(y[0]),
  ]);
}

const root = path.resolve(import.meta.dirname, "..");
const buildDir = process.env.ZK_BUILD_DIR
  ? path.resolve(process.env.ZK_BUILD_DIR)
  : path.join(root, "circom", "build");
const vkPath = path.join(buildDir, "verification_key.json");
const vk = JSON.parse(fs.readFileSync(vkPath, "utf8"));
const ic = vk.IC.map(g1);
const count = Buffer.alloc(4);
count.writeUInt32BE(ic.length, 0);
const bin = Buffer.concat([
  g1(vk.vk_alpha_1),
  g2(vk.vk_beta_2),
  g2(vk.vk_gamma_2),
  g2(vk.vk_delta_2),
  count,
  ...ic,
]);
fs.writeFileSync(path.join(buildDir, "verification_key.bin"), bin);
const hex = bin.toString("hex").match(/.{1,2}/g).join("");
console.log(`Wrote verification_key.bin (${bin.length} bytes) to ${buildDir}`);
if (process.env.VK_RUST_OUT) {
  fs.writeFileSync(
    process.env.VK_RUST_OUT,
    `// Auto-generated from circuits/build/verification_key.json\npub const VERIFICATION_KEY_HEX: &str = "${hex}";\n`,
  );
  console.log(`Wrote Rust VK constant to ${process.env.VK_RUST_OUT}`);
}
