import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  isAddress,
  zeroAddress,
  type Address,
  type EIP1193Provider,
} from "viem";
import { bscTestnet } from "viem/chains";
import { factoryAbi } from "./abi.ts";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export const chain = bscTestnet;
export const PORTAL: Address = "0x000042108465206185A077Edc3F3fd2b49060000";
export const TOKEN_IMPL: Address = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
const envFactory = import.meta.env.VITE_FACTORY;
export const FACTORY: Address = envFactory && isAddress(envFactory) ? envFactory : zeroAddress;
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

export const signMessage = (account: Address, message: string) =>
  walletClient().signMessage({ account, message });

export const wallet = walletClient;

const factory = { address: FACTORY, abi: factoryAbi } as const;
export const listSales = () => publicClient.readContract({ ...factory, functionName: "latestLaunchers", args: [20n] });
export const isSale = (address: Address) =>
  publicClient.readContract({ ...factory, functionName: "isLauncher", args: [address] });
