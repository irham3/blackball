import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { encodeAbiParameters, parseEther, parseEventLogs, type Address, type TransactionReceipt } from "viem";
import { checked, FACTORY, publicClient, shortestVote, wallet } from "./chain.ts";
import { PlainError } from "./errors.ts";
import { configTypes, currencies, PORTAL, portalAbi, TOKEN_IMPL } from "./flap.ts";
import { mineSalt } from "./salt.ts";
import { StatusLine } from "./StatusLine.tsx";
import { useRelayer } from "./useRelayer.ts";
import { useAction, type Step } from "./useAction.ts";

const START = {
  name: "",
  symbol: "",
  unit: "test USD",
  price: "150",
  tickets: "10",
  block: "30",
  hours: "48",
  minutes: "4320",
};
type Draft = typeof START;
/** Small and quick enough for one person to be the creator and every buyer. */
const ALONE: Omit<Draft, "name" | "symbol"> = {
  unit: "test USD",
  price: "750",
  tickets: "2",
  block: "50",
  hours: "24",
  minutes: "10",
};

/** The plan made with the sliders on the first page arrives in the address. */
function draftFromLink(): Draft {
  const query = new URLSearchParams(location.search);
  const draft = { ...START };
  for (const key of ["unit", "price", "tickets", "block"] as const) draft[key] = query.get(key) ?? draft[key];
  return currencies.some(({ unit }) => unit === draft.unit) ? draft : START;
}

/** Names differ, so that a list of trial sales can be told apart. */
const trialName = () => `Trial ${100 + Math.floor(Math.random() * 900)}`;

function lasting(minutes: number) {
  if (minutes >= 2880) return `${+(minutes / 1440).toFixed(1)} days`;
  return minutes >= 120 ? `${+(minutes / 60).toFixed(1)} hours` : `${minutes} minutes`;
}

function createdSale(receipt: TransactionReceipt) {
  const [created] = parseEventLogs({ abi: portalAbi, logs: receipt.logs, eventName: "FlapNewLauncherCreated" });
  return created?.args.launcher;
}

interface Props {
  account: Address | undefined;
  connect: () => void;
  onCreated: (sale: Address) => void;
}

export function CreateSale({ account, connect, onCreated }: Props) {
  const show = (receipt: TransactionReceipt) => {
    const sale = createdSale(receipt);
    if (!sale) throw new PlainError("The transaction went through, but it opened no sale.");
    onCreated(sale);
  };
  const { status, run } = useAction(`new.${account ?? "none"}`, (receipt) => receipt && show(receipt));
  const [relayer] = useRelayer();
  const [draft, setDraft] = useState(draftFromLink);
  const [rulesOpen, setRulesOpen] = useState(false);
  const set = (key: keyof Draft) => (value: string) => setDraft((now) => ({ ...now, [key]: value }));
  const currency = currencies.find(({ unit }) => unit === draft.unit)!;
  const [leastMinutes, setLeastMinutes] = useState(10);
  useEffect(() => {
    // The form keeps its own minimum when the network does not answer, and the contract checks it again.
    shortestVote().then(
      (seconds) => setLeastMinutes(Math.ceil(seconds / 60)),
      (error: unknown) => console.info("Could not read the shortest vote.", error),
    );
  }, []);
  const tickets = Number(draft.tickets) || 0;
  const raise = Number(draft.price) * tickets || 0;
  const tooSmall = raise < currency.minRaise;
  const needed = Math.ceil((tickets * Number(draft.block)) / 100);

  async function create({ report, send }: Step) {
    report("Finding a free address for your token. This takes a few seconds…");
    const salt = await mineSalt(PORTAL, TOKEN_IMPL);
    const data = encodeAbiParameters(configTypes, [
      {
        name: draft.name.trim(),
        symbol: draft.symbol.trim(),
        meta: "",
        salt,
        quoteToken: currency.quoteToken,
        ticketPrice: parseEther(draft.price),
        ticketCount: tickets,
        vetoPercent: Number(draft.block),
        saleDuration: Number(draft.hours) * 3600,
        vetoWindow: Number(draft.minutes) * 60,
      },
    ]);
    const fee = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
    const order = { account: account!, address: PORTAL, abi: portalAbi, functionName: "newLauncher", args: [FACTORY, data], value: fee } as const;
    const receipt = await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract(order));
      return (await wallet()).writeContract(request);
    });
    show(receipt);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("Opening the sale", create);
  }

  return (
    <>
      {/* A closed group would hide the field the browser complains about. */}
      <form className="panel create" onSubmit={submit} onInvalidCapture={() => setRulesOpen(true)}>
        <div className="fields">
          <Field label="Token name" value={draft.name} set={set("name")} maxLength={40} placeholder="Quiet Ledger" {...WORD} />
          <Field label="Symbol" value={draft.symbol} set={set("symbol")} maxLength={12} placeholder="LEDGER" {...WORD} />
          <Field
            label="Ticket price"
            value={draft.price}
            set={set("price")}
            inputMode="decimal"
            pattern="[0-9]{1,12}([.][0-9]{1,18})?"
            title="A number such as 0.25, with at most 18 decimals"
          >
            <select
              aria-label="Paid in"
              value={draft.unit}
              onChange={(event) => {
                const next = currencies.find((item) => item.unit === event.target.value)!;
                setDraft((now) => ({ ...now, unit: next.unit, price: next.price }));
              }}
            >
              {currencies.map((item) => (
                <option key={item.unit}>{item.unit}</option>
              ))}
            </select>
          </Field>
          <Field label="Tickets" value={draft.tickets} set={set("tickets")} type="number" min={2} max={1000} />
        </div>
        <details className="rules" open={rulesOpen} onToggle={(event) => setRulesOpen(event.currentTarget.open)}>
          <summary>Rules for the vote and the sale</summary>
          <div className="fields">
            <Field label="Tickets that block a payout (%)" value={draft.block} set={set("block")} type="number" min={10} max={50} />
            <Field label="Time to vote (minutes)" value={draft.minutes} set={set("minutes")} type="number" min={leastMinutes} max={525600} />
            <Field label="Sale length (hours)" value={draft.hours} set={set("hours")} type="number" min={1} max={8760} />
          </div>
        </details>
        <p className="muted">
          {needed} of {tickets} votes block a payout. Buyers have {lasting(Number(draft.minutes))} to vote, and the sale stays
          open for {lasting(Number(draft.hours) * 60)}. You cannot change this later.
        </p>
        <p className={tooSmall ? "warning" : undefined}>
          {tooSmall
            ? `This raises ${raise.toLocaleString("en", { maximumFractionDigits: 4 })} ${currency.unit}. Flap needs about ${currency.minRaise.toLocaleString("en")} to launch, so raise the price or the number of tickets.`
            : `You pay 0.005 tBNB to Flap and the network fee. A full sale raises ${raise.toLocaleString("en", { maximumFractionDigits: 4 })} ${currency.unit} for the trading pool.`}
        </p>
        {account ? (
          <button className="btn big" disabled={status.busy || tooSmall}>
            Open the sale
          </button>
        ) : (
          <button type="button" className="btn big" onClick={connect}>
            Connect a wallet to open it
          </button>
        )}
        <StatusLine status={status} />
      </form>
      <aside className="after">
        <h2>What happens next</h2>
        <ol>
          <li>You get a page and a link to send to buyers.</li>
          <li>The last ticket sold launches your token on Flap.</li>
          <li>Trades pay a tax into the sale, and you ask for it.</li>
          <li>Your buyers vote. If too few object, you withdraw it.</li>
        </ol>
        <h2>Only trying it out?</h2>
        <p>
          With two tickets and a 10-minute vote you can be the creator and every buyer. The price goes up, so that two
          tickets raise what Flap needs.
          {relayer === "off" && " Our relayer is off, so to vote in secret, you will add a second account to your wallet."}
        </p>
        <button type="button" className="btn line" onClick={() => setDraft((now) => ({ name: now.name || trialName(), symbol: now.symbol || "TRIAL", ...ALONE }))}>
          Fill in a sale for one person
        </button>
      </aside>
    </>
  );
}

const WORD = { pattern: ".*[^ ].*", title: "Write at least one letter" };

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  value: string;
  set: (value: string) => void;
  /** A choice that belongs to the number, such as its currency. */
  children?: ReactNode;
}

function Field({ label, value, set, children, ...input }: FieldProps) {
  return (
    <div className="field">
      <label>
        {label}
        <input {...input} value={value} onChange={(event) => set(event.target.value)} autoComplete="off" required />
      </label>
      {children}
    </div>
  );
}
