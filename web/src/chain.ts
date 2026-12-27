import {
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  fallback,
  http,
  isAddress,
  type Address,
  type EIP1193Provider,
  UserRejectedRequestError,
} from "viem";
import { factoryAbi, launcherAbi } from "./abi.ts";
import { PlainError } from "./errors.ts";
import { BLACKBALL_FACTORY, PUBLIC_RPCS } from "./flap.ts";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

// Written out because `viem/chains` brings every chain, and one of them needs a Node module.
export const chain = defineChain({
  id: 97,
  name: "BNB Smart Chain Testnet",
  nativeCurrency: { decimals: 18, name: "BNB", symbol: "tBNB" },
  rpcUrls: { default: { http: PUBLIC_RPCS } },
  blockExplorers: { default: { name: "BscScan", url: "https://testnet.bscscan.com" } },
  contracts: { multicall3: { address: "0xca11bde05977b3631167028862be2a173976ca11", blockCreated: 17422483 } },
  testnet: true,
});
const envFactory = import.meta.env.VITE_FACTORY;
export const FACTORY: Address = envFactory && isAddress(envFactory) ? envFactory : BLACKBALL_FACTORY;
const rpcUrl = import.meta.env.VITE_RPC_URL;
export const publicClient = createPublicClient({
  chain,
  transport: rpcUrl ? http(rpcUrl) : fallback(PUBLIC_RPCS.map((url) => http(url, { timeout: 6_000, retryCount: 1 }))),
});

function walletClient() {
  if (!window.ethereum) throw new PlainError("There is no wallet in this browser.");
  return createWalletClient({ chain, transport: custom(window.ethereum) });
}

export const hasWallet = () => Boolean(window.ethereum);

/** Moves the wallet to BSC testnet, and adds the network first when the wallet does not know it. */
export async function switchToTestnet() {
  const client = walletClient();
  if ((await client.getChainId()) === chain.id) return;
  try {
    await client.switchChain({ id: chain.id });
  } catch (error) {
    if (error instanceof UserRejectedRequestError) throw error;
    await client.addChain({ chain });
    await client.switchChain({ id: chain.id });
  }
}

export async function connect(): Promise<Address> {
  const [account] = await walletClient().requestAddresses();
  return account;
}

/** A wallet can move to another network after connecting, so every action asks for BSC testnet again. */
export async function wallet() {
  await switchToTestnet();
  return walletClient();
}

/** Checks a transaction before the wallet asks. A node can lag behind the last step, so a refusal gets a second look. */
export async function checked<T>(simulate: () => Promise<T>): Promise<T> {
  try {
    return await simulate();
  } catch {
    // The second attempt reports the reason if there is one.
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    return simulate();
  }
}

export const signMessage = async (account: Address, message: string) =>
  (await wallet()).signMessage({ account, message });

const factory = { address: FACTORY, abi: factoryAbi } as const;
export const listSales = () => publicClient.readContract({ ...factory, functionName: "latestLaunchers", args: [20n] });
export const isSale = (address: Address) =>
  publicClient.readContract({ ...factory, functionName: "isLauncher", args: [address] });
/** The shortest time to vote, in seconds, that a creator may pick on this factory. */
export async function shortestVote() {
  const implementation = await publicClient.readContract({ ...factory, functionName: "implementation" });
  return publicClient.readContract({ address: implementation, abi: launcherAbi, functionName: "minVetoWindow" });
}
