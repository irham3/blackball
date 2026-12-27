import { Component, type ErrorInfo, type ReactNode } from "react";

/** What a visitor sees when a page breaks: what is safe, and a way on. */
export class Recovery extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="desk broken">
        <h1>This page stopped working</h1>
        <p>Your tickets and votes are on the chain, so nothing is lost. Reload to carry on where you were.</p>
        <div className="pair">
          <button className="btn" onClick={() => location.reload()}>
            Reload the page
          </button>
          <a className="btn line" href="/">
            Go to the first page
          </a>
        </div>
      </main>
    );
  }
}
