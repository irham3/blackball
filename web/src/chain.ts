import {
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  http,
  isAddress,
  type Address,
  type EIP1193Provider,
} from "viem";
import { factoryAbi } from "./abi.ts";
import { BLACKBALL_FACTORY } from "./flap.ts";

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
  rpcUrls: { default: { http: ["https://data-seed-prebsc-1-s1.bnbchain.org:8545"] } },
  blockExplorers: { default: { name: "BscScan", url: "https://testnet.bscscan.com" } },
  contracts: { multicall3: { address: "0xca11bde05977b3631167028862be2a173976ca11", blockCreated: 17422483 } },
  testnet: true,
});
const envFactory = import.meta.env.VITE_FACTORY;
export const FACTORY: Address = envFactory && isAddress(envFactory) ? envFactory : BLACKBALL_FACTORY;
export const publicClient = createPublicClient({ chain, transport: http(import.meta.env.VITE_RPC_URL) });

function walletClient() {
  if (!window.ethereum) throw new Error("There is no wallet in this browser.");
  return createWalletClient({ chain, transport: custom(window.ethereum) });
}

export const hasWallet = () => Boolean(window.ethereum);

export async function connect(): Promise<Address> {
  const wallet = walletClient();
  const [account] = await wallet.requestAddresses();
  try {
    await wallet.switchChain({ id: chain.id });
  } catch {
    await wallet.addChain({ chain });
    await wallet.switchChain({ id: chain.id });
  }
  return account;
}

/** A wallet can move to another network after connecting, so every action asks for BSC testnet again. */
export async function wallet() {
  const client = walletClient();
  if ((await client.getChainId()) !== chain.id) await client.switchChain({ id: chain.id });
  return client;
}

export const signMessage = async (account: Address, message: string) =>
  (await wallet()).signMessage({ account, message });

const factory = { address: FACTORY, abi: factoryAbi } as const;
export const listSales = () => publicClient.readContract({ ...factory, functionName: "latestLaunchers", args: [20n] });
export const isSale = (address: Address) =>
  publicClient.readContract({ ...factory, functionName: "isLauncher", args: [address] });
