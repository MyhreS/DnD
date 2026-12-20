import { Component, type ReactNode } from "react";
import { StatePanel, StateScreen } from "./StatePanel";

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

/** Last line of defence — keeps a render crash from showing a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Unhandled UI error", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <StateScreen>
          <StatePanel
            alert
            eyebrow="Something went wrong"
            title="The lantern flickered out"
            actions={
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                Reload
              </button>
            }
          >
            <p>Reload the page to return to the hunt. Your sheets are saved.</p>
          </StatePanel>
        </StateScreen>
      );
    }
    return this.props.children;
  }
}
