import { Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center px-6 text-center">
      <p className="text-6xl" aria-hidden>
        🧭
      </p>
      <h1 className="mt-4 text-2xl font-black text-white">Lost your way?</h1>
      <p className="mt-2 text-sm font-bold text-white/55">
        This page doesn't exist.
      </p>
      <button
        onClick={() => setLocation("/")}
        className="tb-btn mt-6 flex items-center gap-2 px-6 py-3 text-sm"
      >
        <Home className="h-4 w-4" />
        Go Home
      </button>
    </div>
  );
}
