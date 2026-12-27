import type { ReactNode } from "react";
import { BLACKBALL_FACTORY, PORTAL, TEST_USD } from "./flap.ts";
import { RUN } from "./run.ts";
import { VoteSearch } from "./VoteSearch.tsx";
import { EXPLORER, FAUCET, FAUCET_BOT, REPO, useCopy, WALLET_INSTALL } from "./shared.tsx";

const SECTIONS = [
  ["docs-start", "Start here"],
  ["docs-vote", "Vote in a live sale"],
  ["docs-open", "Open a sale"],
  ["docs-read", "Read a sale from code"],
  ["docs-private", "What stays private"],
  ["docs-state", "What works today"],
  ["docs-addresses", "Addresses"],
] as const;

const READ_SALE = `import { createPublicClient, http, parseAbi } from "viem";
import { bscTestnet } from "viem/chains";

const transport = http("https://bsc-testnet-rpc.publicnode.com");
const client = createPublicClient({ chain: bscTestnet, transport });
const sale = {
  address: "${RUN.sale}",
  abi: parseAbi([
    "function payoutCount() view returns (uint256)",
    "function payouts(uint256) view returns (uint256, uint256, uint32, bool)",
    "function vetoesNeeded() view returns (uint32)",
  ]),
};
const read = (functionName, ...args) => client.readContract({ ...sale, functionName, args });

const needed = await read("vetoesNeeded");
const [amount, deadline, vetoes, settled] = await read("payouts", await read("payoutCount"));
console.log({ amount, vetoes, needed, blocked: settled && vetoes >= needed });`;

const SEES = [
  ["Who bought tickets, and what they paid", "Everyone"],
  ["How many voted to block, when, and the result", "Everyone"],
  ["Which ticket cast a vote", "Nobody. The proof only says that a ticket holder made it"],
  ["Your internet address with your vote", "The relayer, if you use it. It writes nothing down"],
  ["Which sale your browser reads", "The public BSC node the site asks"],
];

const ADDRESSES = [
  ["Blackball factory", BLACKBALL_FACTORY],
  ["Finished sale, payout blocked", RUN.sale],
  ["Flap Pool Launch Portal", PORTAL],
  ["Test USD", TEST_USD],
] as const;

export default function Docs() {
  const [copied, copy] = useCopy();
  return (
    <div className="docs">
      <header>
        <div className="wrap">
          <h1>How to use Blackball</h1>
          <p>Everything here runs in your browser on BSC testnet, with test money only.</p>
        </div>
      </header>
      <div className="wrap ivory-body">
        <nav aria-label="On this page">
          {SECTIONS.map(([id, title]) => (
            <a key={id} href={`#${id}`}>
              {title}
            </a>
          ))}
        </nav>
        <article>
          <Section id="docs-start">
            <p>
              The <a href="/#example">example sale</a> needs no wallet. Buy the last three tickets, ask for the tax and
              drop black: your browser builds the same proof the contract checks. The numbers in it are made up and
              nothing is sent.
            </p>
          </Section>
          <Section id="docs-vote">
            <ol>
              <li>
                Install a browser wallet such as <a href={WALLET_INSTALL}>MetaMask</a>, open the{" "}
                <a href="/app">live sales</a> and connect it. The app adds BSC testnet for you.
              </li>
              <li>
                Get free tBNB for the network fees from the <a href={FAUCET}>BNB Chain faucet</a>. It asks for 0.002 BNB on
                mainnet in the same wallet. Without that, ask <a href={FAUCET_BOT}>BNB Chain&rsquo;s Telegram bot</a>.
              </li>
              <li>
                Buy a ticket. Test USD is free, so the app mints what the ticket costs. You also sign a message, and that
                signature is the only key to your vote.
              </li>
              <li>
                The last ticket launches the token on Flap in the same transaction. If the sale does not fill in time,
                everyone gets their money back.
              </li>
              <li>
                When the creator asks for the trade tax, press <b>Make my secret vote</b> and send it through the relayer.
                Not voting lets the payout through.
              </li>
            </ol>
            <p>
              While the relayer is off, copy the proof and send it from a wallet that has nothing to do with the sale. The
              wallet that sends a vote is public, so your ticket wallet would give you away.
            </p>
          </Section>
          <Section id="docs-open">
            <p>
              Under <a href="/app#open">Open a sale</a>, set the price, the number of tickets, the share that can block, and
              how long buyers may vote. Flap charges 0.005 tBNB per sale and launches a token only if the sale raises about
              1,500 test USD or 2.5 tBNB. The <a href="#sale">planner</a> shows both before you pay.
            </p>
            <p>
              To try every step alone, press <b>Fill in a sale for one person</b>. It sets two tickets and 10 minutes to
              vote. Buy both, buy and sell some of the token so that it pays tax, ask for that tax, and vote on it.
            </p>
            <p>
              As the creator you can only ask for the tax. If too few buyers object by the deadline, anyone can settle the
              payout and you withdraw it.
            </p>
          </Section>
          <Section id="docs-read">
            <p>Every sale is a public contract. This reads the last payout of our finished sale with viem.</p>
            <div className="code">
              <button className="copy" onClick={() => copy(READ_SALE)}>
                <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
              </button>
              <pre tabIndex={0} aria-label="Read a sale with viem">
                {READ_SALE}
              </pre>
            </div>
            <p>
              The contracts, their tests and the relayer are in the <a href={REPO}>repository</a>.
            </p>
          </Section>
          <Section id="docs-private">
            <table>
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">Who can see it</th>
                </tr>
              </thead>
              <tbody>
                {SEES.map(([what, who]) => (
                  <tr key={what}>
                    <th scope="row">{what}</th>
                    <td>{who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              With ten tickets you hide among ten, and if all ten vote, everyone knows you did. The{" "}
              <a href={`${REPO}/blob/main/THREAT-MODEL.md`}>threat model</a> lists every way the privacy can fail.
            </p>
            <p>
              Anyone can see when a vote arrived, so wait a while before you send yours. You can{" "}
              <a href="#onchain">search three real votes</a> below for the wallet that made them.
            </p>
          </Section>
          <Section id="docs-state">
            <p>
              Our script ran a whole sale on public BSC testnet through Flap&rsquo;s own Portal, from ten tickets to a
              blocked payout. One operator held all the wallets. Each step is in the{" "}
              <a href={`${REPO}/blob/main/docs/testnet-run.md`}>list of transactions</a>.
            </p>
            <p>
              The contracts have had no audit. Mainnet is not possible until Flap reviews the factory and turns it on.
            </p>
          </Section>
          <Section id="docs-addresses">
            <dl>
              {ADDRESSES.map(([what, address]) => (
                <div key={address}>
                  <dt>{what}</dt>
                  <dd>
                    <a href={`${EXPLORER}/address/${address}`}>{address}</a>
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        </article>
      </div>
      <VoteSearch />
    </div>
  );
}

function Section({ id, children }: { id: (typeof SECTIONS)[number][0]; children: ReactNode }) {
  return (
    <section id={id}>
      <h2>{SECTIONS.find(([key]) => key === id)![1]}</h2>
      {children}
    </section>
  );
}
