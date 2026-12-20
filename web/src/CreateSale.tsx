import { useState, type FormEvent } from "react";
import { encodeAbiParameters, parseEther, parseEventLogs, type Address } from "viem";
import { FACTORY, PORTAL, publicClient, TOKEN_IMPL, wallet } from "./chain.ts";
import { mineSalt } from "./salt.ts";
import { StatusLine } from "./SalePanel.tsx";
import { useAction } from "./useAction.ts";

const portalAbi = [
  {
    type: "function",
    name: "newLauncher",
    stateMutability: "payable",
    inputs: [
      { name: "launcherFactory", type: "address" },
      { name: "data", type: "bytes" },
    ],
    outputs: [{ name: "launcher", type: "address" }],
  },
  { type: "function", name: "SALT_LOCK_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "event",
    name: "FlapNewLauncherCreated",
    inputs: [
      { name: "launcher", type: "address", indexed: false },
      { name: "launcherFactory", type: "address", indexed: false },
      { name: "creator", type: "address", indexed: false },
      { name: "description", type: "string", indexed: false },
    ],
  },
] as const;

const configTypes = [
  {
    type: "tuple",
    components: [
      { name: "name", type: "string" },
      { name: "symbol", type: "string" },
      { name: "meta", type: "string" },
      { name: "salt", type: "bytes32" },
      { name: "ticketPrice", type: "uint256" },
      { name: "ticketCount", type: "uint32" },
      { name: "vetoPercent", type: "uint8" },
      { name: "saleDuration", type: "uint32" },
      { name: "vetoWindow", type: "uint32" },
    ],
  },
] as const;

const fields = [
  { name: "name", label: "Token name", value: "Quiet Ledger", type: "text" },
  { name: "symbol", label: "Symbol", value: "LEDGER", type: "text" },
  { name: "ticketPrice", label: "Ticket price (tBNB)", value: "0.25", type: "text", inputMode: "decimal" as const },
  { name: "ticketCount", label: "Tickets", value: "10", type: "number", min: 2, max: 1000 },
  { name: "vetoPercent", label: "Veto share (10 to 50%)", value: "30", type: "number", min: 10, max: 50 },
  { name: "saleHours", label: "Sale length (hours)", value: "48", type: "number", min: 1 },
  { name: "vetoMinutes", label: "Veto window (minutes)", value: "4320", type: "number", min: 1 },
];

export function CreateSale({ account, onCreated }: { account: Address | undefined; onCreated: (sale: Address) => void }) {
  const { status, run } = useAction();
  const [raise, setRaise] = useState(2.5);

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
          ticketPrice: parseEther(text("ticketPrice")),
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
      const hash = await wallet().writeContract(request);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      const [created] = parseEventLogs({ abi: portalAbi, logs: receipt.logs, eventName: "FlapNewLauncherCreated" });
      if (!created) throw new Error("The sale was not created.");
      onCreated(created.args.launcher);
      return hash;
    });
  }

  return (
    <form
      className="create"
      onSubmit={submit}
      onChange={(event) => {
        const form = new FormData(event.currentTarget);
        setRaise(Number(form.get("ticketPrice")) * Number(form.get("ticketCount")) || 0);
      }}
    >
      <h3>Open a sale</h3>
      <div className="fields">
        {fields.map((field) => (
          <label key={field.name}>
            {field.label}
            <input
              name={field.name}
              type={field.type}
              inputMode={field.inputMode}
              min={field.min}
              max={field.max}
              defaultValue={field.value}
              autoComplete="off"
              required
            />
          </label>
        ))}
      </div>
      <p className={raise < 2.5 ? "warning" : "muted"}>
        This sale raises {raise.toLocaleString("en", { maximumFractionDigits: 4 })} tBNB.{" "}
        {raise < 2.5
          ? "Flap needs about 2.5 tBNB to launch, so a sale this small can never finish."
          : "That is enough for Flap to launch the token when the last ticket sells."}
      </p>
      <button disabled={status.busy || !account || raise < 2.5}>{account ? "Create the sale" : "Connect a wallet first"}</button>
      <StatusLine status={status} />
    </form>
  );
}
