import { APP_NAME } from "@/config";

export function Splash({ message = "Opening the book" }: { message?: string }) {
  return (
    <div className="splash book-opening" role="status">
      <img src="/world/title.webp" alt={APP_NAME} />
      <span aria-hidden="true" />
      {message}
    </div>
  );
}
