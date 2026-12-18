import { Component, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

/** If any screen crashes, show a way back instead of a blank page. */
class SafeBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("SafeGrow screen crashed:", error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas p-6">
        <div className="max-w-sm rounded-[28px] bg-white p-8 text-center shadow-sm">
          <p className="text-[20px] font-bold text-navy">Something went wrong on this screen</p>
          <p className="mt-2 text-[14px] text-mute">Your data is safe. Reload to start again.</p>
          <button onClick={() => window.location.reload()} className="mt-5 rounded-full bg-navy px-6 py-3 text-[15px] font-bold text-white">Reload</button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <SafeBoundary><App /></SafeBoundary>
  </StrictMode>,
);
