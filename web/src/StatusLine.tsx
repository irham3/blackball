import { explorerTx } from "./shared.tsx";
import type { Status } from "./useAction.ts";

export function StatusLine({ status: { message, failed, hash, checkAgain } }: { status: Status }) {
  return (
    <div className={failed ? "status failed" : "status"}>
      <p role="status">{message}</p>
      {hash && (
        <a href={explorerTx(hash)} target="_blank" rel="noreferrer">
          See it on BscScan
        </a>
      )}
      {checkAgain && (
        <button type="button" className="btn line" onClick={checkAgain}>
          Check again
        </button>
      )}
    </div>
  );
}
