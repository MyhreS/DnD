import { APP_NAME } from "@/config";
import "./state-panel.css";

export function Splash({ message = "Opening the book" }: { message?: string }) {
  return (
    <div className="splash-screen book-opening" role="status">
      <img src="/world/title.webp" alt={APP_NAME} />
      <span aria-hidden="true" />
      {message}
    </div>
  );
}
