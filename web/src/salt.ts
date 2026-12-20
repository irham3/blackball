import { concatHex, getContractAddress, keccak256, toHex, type Address, type Hex } from "viem";

/** Creation code of the EIP-1167 clone the Portal deploys for every launch token. */
export const cloneInitCode = (implementation: Address): Hex =>
  concatHex(["0x3d602d80600a3d3981f3363d3d373d3d3d363d73", implementation, "0x5af43d82803e903d91602b57fd5bf3"]);

/** Finds a salt whose token address ends in 7777, as the Portal requires. About 65,000 tries. */
export async function mineSalt(portal: Address, implementation: Address): Promise<Hex> {
  const bytecodeHash = keccak256(cloneInitCode(implementation));
  const seed = keccak256(crypto.getRandomValues(new Uint8Array(32)));
  for (let i = 0; ; i++) {
    const salt = keccak256(concatHex([seed, toHex(i, { size: 32 })]));
    const token = getContractAddress({ opcode: "CREATE2", from: portal, salt, bytecodeHash });
    if (token.endsWith("7777")) return salt;
    // Yield so the page stays responsive while mining.
    if (i % 2000 === 1999) await new Promise((done) => setTimeout(done));
  }
}
