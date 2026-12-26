import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  isAddress,
  type Address,
  type EIP1193Provider,
} from "viem";
import { bscTestnet } from "viem/chains";
import { factoryAbi } from "./abi.ts";
import { BLACKBALL_FACTORY } from "./flap.ts";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export const chain = bscTestnet;
const envFactory = import.meta.env.VITE_FACTORY;
export const FACTORY: Address = envFactory && isAddress(envFactory) ? envFactory : BLACKBALL_FACTORY;
export const publicClient = createPublicClient({ chain, transport: http(import.meta.env.VITE_RPC_URL) });

function walletClient() {
  if (!window.ethereum) throw new Error("No browser wallet found. Install MetaMask or a similar wallet.");
  return createWalletClient({ chain, transport: custom(window.ethereum) });
}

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
