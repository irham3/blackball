import { useEffect, useState, type FormEvent } from "react";
import { encodeAbiParameters, parseEther, parseEventLogs, type Address } from "viem";
import { FACTORY, publicClient, shortestVote, wallet } from "./chain.ts";
import { configTypes, currencies, PORTAL, portalAbi, TOKEN_IMPL } from "./flap.ts";
import { mineSalt } from "./salt.ts";
import { StatusLine } from "./SalePanel.tsx";
import { useAction } from "./useAction.ts";

const fields = [
  { name: "name", label: "Token name", value: "Quiet Ledger", type: "text", maxLength: 40 },
  { name: "symbol", label: "Symbol", value: "LEDGER", type: "text", maxLength: 12 },
  { name: "ticketCount", label: "Tickets", value: "10", type: "number", min: 2, max: 1000 },
  { name: "vetoPercent", label: "Votes that block (10 to 50%)", value: "30", type: "number", min: 10, max: 50 },
  { name: "saleHours", label: "Sale length (hours)", value: "48", type: "number", min: 1, max: 8760 },
  { name: "vetoMinutes", label: "Time to vote (minutes)", value: "4320", type: "number", min: 10, max: 525600 },
];

interface Props {
  account: Address | undefined;
  connect: () => void;
  onCreated: (sale: Address) => void;
}

export function CreateSale({ account, connect, onCreated }: Props) {
  const { status, run } = useAction();
  const [currency, setCurrency] = useState<(typeof currencies)[number]>(currencies[1]);
  const [price, setPrice] = useState<string>(currencies[1].price);
  const [tickets, setTickets] = useState(10);
  const [leastMinutes, setLeastMinutes] = useState(10);
  useEffect(() => {
    shortestVote().then((seconds) => setLeastMinutes(Math.ceil(seconds / 60)), () => undefined);
  }, []);
  const raise = Number(price) * tickets || 0;
  const tooSmall = raise < currency.minRaise;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();
    void run("Creating the sale", async () => {
      const salt = await mineSalt(PORTAL, TOKEN_IMPL);
      const data = encodeAbiParameters(configTypes, [
        {
          name: text("name"),
          symbol: text("symbol"),
          meta: "",
          salt,
          quoteToken: currency.quoteToken,
          ticketPrice: parseEther(price.trim()),
          ticketCount: Number(text("ticketCount")),
          vetoPercent: Number(text("vetoPercent")),
          saleDuration: Number(text("saleHours")) * 3600,
          vetoWindow: Number(text("vetoMinutes")) * 60,
        },
      ]);
      const fee = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
      const { request } = await publicClient.simulateContract({
        account: account!,
        address: PORTAL,
        abi: portalAbi,
        functionName: "newLauncher",
        args: [FACTORY, data],
        value: fee,
      });
      const hash = await (await wallet()).writeContract(request);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      const [created] = parseEventLogs({ abi: portalAbi, logs: receipt.logs, eventName: "FlapNewLauncherCreated" });
      if (!created) throw new Error("The sale was not created.");
      onCreated(created.args.launcher);
      return hash;
    });
  }

  return (
    <form
      className="panel create"
      onSubmit={submit}
      onChange={(event) => setTickets(Number(new FormData(event.currentTarget).get("ticketCount")))}
    >
      <h2>Open a sale</h2>
      <div className="fields">
        <label>
          Paid in
          <select
            value={currency.unit}
            onChange={(event) => {
              const next = currencies.find((item) => item.unit === event.target.value)!;
              setCurrency(next);
              setPrice(next.price);
            }}
          >
            {currencies.map((item) => (
              <option key={item.unit}>{item.unit}</option>
            ))}
          </select>
        </label>
        <label>
          Ticket price ({currency.unit})
          <input
            inputMode="decimal"
            pattern="[0-9]{1,12}([.][0-9]{1,18})?"
            title="A number such as 0.25, with at most 18 decimals"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            autoComplete="off"
            required
          />
        </label>
        {fields.map((field) => (
          <label key={field.name}>
            {field.label}
            <input
              name={field.name}
              type={field.type}
              min={field.name === "vetoMinutes" ? leastMinutes : field.min}
              max={field.max}
              maxLength={field.maxLength}
              pattern={field.type === "text" ? ".*[^ ].*" : undefined}
              title={field.type === "text" ? "Write at least one letter" : undefined}
              defaultValue={field.value}
              autoComplete="off"
              required
            />
          </label>
        ))}
      </div>
      <p className={tooSmall ? "warning" : "muted"}>
        This sale raises {raise.toLocaleString("en", { maximumFractionDigits: 4 })} {currency.unit}.{" "}
        {tooSmall
          ? `Flap needs about ${currency.minRaise.toLocaleString("en")} ${currency.unit} to launch, so a sale this small can never finish.`
          : "That is enough for Flap to launch the token when the last ticket sells. Flap charges 0.005 tBNB to open a sale, on top of the network fee."}
      </p>
      {account ? (
        <button className="btn big" disabled={status.busy || tooSmall}>
          Create the sale
        </button>
      ) : (
        <button type="button" className="btn big" onClick={connect}>
          Connect a wallet to create it
        </button>
      )}
      <StatusLine status={status} />
    </form>
  );
}
