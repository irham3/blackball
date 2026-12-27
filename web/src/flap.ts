import { parseAbi, parseAbiParameters, zeroAddress, type Address } from "viem";

export const PORTAL: Address = "0x000042108465206185A077Edc3F3fd2b49060000";
export const TOKEN_IMPL: Address = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
/** Our factory on BSC testnet. Its address is public, so the site and the relayer need no setting for it. */
export const BLACKBALL_FACTORY: Address = "0xd95291C86793Af5141a3628aE0a628d473F8B139";
/** The dollar Flap's testnet Portal launches against. Anyone can mint it and it has no value. */
export const TEST_USD: Address = "0x190C989D5665a0e404B444b53CAE9AbCfb600157";

/** The PancakeSwap V2 router on BSC testnet that trades Flap's pools. */
export const ROUTER: Address = "0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3";
export const routerAbi = parseAbi([
  "function WETH() view returns (address)",
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
  "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable",
  "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
]);

/** Public BSC testnet nodes, asked in this order. The next one answers when one is down. */
export const PUBLIC_RPCS = ["https://bsc-testnet-rpc.publicnode.com", "https://data-seed-prebsc-1-s1.bnbchain.org:8545"];

export const portalAbi = parseAbi([
  "function newLauncher(address launcherFactory, bytes data) payable returns (address launcher)",
  "function SALT_LOCK_FEE() view returns (uint256)",
  "event FlapNewLauncherCreated(address launcher, address launcherFactory, address creator, string description)",
]);

/** A launched token's tax waits in its processor until anyone dispatches it. */
export const taxAbi = parseAbi([
  "function taxProcessor() view returns (address)",
  "function marketQuoteBalance() view returns (uint256)",
  "function dispatch()",
]);

export const usdAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
]);

/** `Config` in BlackballLauncher.sol. */
export const configTypes = parseAbiParameters([
  "Config config",
  "struct Config { string name; string symbol; string meta; bytes32 salt; address quoteToken; uint256 ticketPrice; uint32 ticketCount; uint8 vetoPercent; uint32 saleDuration; uint32 vetoWindow; }",
]);

/** The Portal launches with half the supply in the pool only if the pool is worth about 1,500 dollars. */
export const currencies = [
  { quoteToken: zeroAddress, unit: "tBNB", minRaise: 2.5, price: "0.25" },
  { quoteToken: TEST_USD, unit: "test USD", minRaise: 1500, price: "150" },
] as const;
export const currencyOf = (quoteToken: Address) =>
  currencies.find((item) => item.quoteToken.toLowerCase() === quoteToken.toLowerCase());
