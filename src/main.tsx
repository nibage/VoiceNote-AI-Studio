import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import "./styles/global.css";
class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: string }
> {
  state = { error: "" };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? (
      <main className="panel">
        <h1>Aplikaci se nepodařilo načíst.</h1>
        <p>{this.state.error}</p>
        <p>
          Zkontrolujte, zda prohlížeč povoluje IndexedDB a úložiště. Obnovení
          stránky nemaže již uložené nahrávky.
        </p>
        <button onClick={() => location.reload()}>Zkusit znovu</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
