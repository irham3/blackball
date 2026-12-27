import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { chain, connect, publicClient, switchToTestnet } from "./chain.ts";
import { explain } from "./errors.ts";

/** Remembers that this browser connected before, so a reload keeps the connection. It holds no address. */
const CONNECTED = "blackball.connected";

/** The connected account, the network it is on, and its test BNB. */
export function useWallet() {
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [error, setError] = useState<string>();
  const balance = useBalance(account);

  const attempt = useCallback(async (action: () => Promise<void>) => {
    try {
      await action();
      setError(undefined);
    } catch (failure) {
      setError(explain(failure));
    }
  }, []);

  useEffect(() => {
    const ethereum = window.ethereum;
    if (!ethereum) return;
    const onAccounts = (accounts: Address[]) => {
      if (localStorage.getItem(CONNECTED)) setAccount(accounts[0]);
    };
    const onChain = (id: string) => setChainId(Number(id));
    ethereum.request({ method: "eth_accounts" }).then(onAccounts, () => undefined);
    ethereum.request({ method: "eth_chainId" }).then(onChain, () => undefined);
    ethereum.on("accountsChanged", onAccounts);
    ethereum.on("chainChanged", onChain);
    return () => {
      ethereum.removeListener("accountsChanged", onAccounts);
      ethereum.removeListener("chainChanged", onChain);
    };
  }, []);

  const switchNetwork = () => void attempt(switchToTestnet);
  const connectWallet = () =>
    void attempt(async () => {
      const next = await connect();
      localStorage.setItem(CONNECTED, "1");
      setAccount(next);
      await switchToTestnet();
    });
  const disconnect = () => {
    localStorage.removeItem(CONNECTED);
    setAccount(undefined);
    setError(undefined);
  };

  const wrongNetwork = account !== undefined && chainId !== undefined && chainId !== chain.id;
  return { account, balance, error, wrongNetwork, connect: connectWallet, disconnect, switchNetwork };
}

function useBalance(account: Address | undefined) {
  const [read, setRead] = useState<{ account: Address; balance: bigint }>();
  useEffect(() => {
    if (!account) return;
    const check = () =>
      publicClient.getBalance({ address: account }).then(
        (balance) => setRead({ account, balance }),
        () => undefined,
      );
    void check();
    const timer = setInterval(() => void check(), 8000);
    return () => clearInterval(timer);
  }, [account]);
  return read?.account === account ? read?.balance : undefined;
}
