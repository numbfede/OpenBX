import { GlassCard } from "../components/GlassCard";
import { useAppStore } from "../store/useAppStore";
import type { GameModePreset } from "../services/types";

const presets: { id: GameModePreset; title: string; body: string; kicker: string }[] = [
  {
    id: "competitive",
    title: "Competitiva",
    body: "Massima priorità a performance e meno overlay. Non forziamo lo scheduling GPU accelerato: su alcuni giochi aumenta lo stutter.",
    kicker: "( 01 )",
  },
  {
    id: "balanced",
    title: "Bilanciata",
    body: "Performance + utilizzo normale del PC.",
    kicker: "( 02 )",
  },
  {
    id: "streaming",
    title: "Streaming",
    body: "Gaming + OBS/streaming, senza chiudere il resto.",
    kicker: "( 03 )",
  },
  {
    id: "default",
    title: "Predefinita",
    body: "Ripristina le impostazioni Windows normali.",
    kicker: "( 04 )",
  },
];

export function GameModeScreen() {
  const applyGameMode = useAppStore((state) => state.applyGameMode);
  const busy = useAppStore((state) => state.busy);
  const active = useAppStore((state) => state.gameMode);

  return (
    <div className="mx-auto max-w-3xl py-8">
      <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--faint)]">( 03 ) — Modalità gioco</p>
      <h2 className="mt-3 text-4xl font-medium tracking-tight">MODALITÀ GIOCO</h2>
      <p className="mt-3 max-w-xl text-[15px] text-[color:var(--muted)]">
        Quattro scelte. Competitiva spegne Game Bar e non attiva HAGS. Non è un pacchetto FPS.
      </p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {presets.map((preset) => (
          <button
            key={preset.id}
            disabled={busy}
            className="text-left disabled:opacity-50"
            onClick={() => void applyGameMode(preset.id)}
          >
            <GlassCard className={`h-full transition duration-200 hover:bg-white/5 ${active === preset.id ? "ring-1 ring-ready/60" : ""}`}>
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[color:var(--faint)]">{preset.kicker}</p>
                {active === preset.id ? (
                  <span className="rounded-full bg-ready/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-ready">Attiva</span>
                ) : null}
              </div>
              <h3 className="mt-4 text-2xl font-medium">{preset.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[color:var(--muted)]">{preset.body}</p>
            </GlassCard>
          </button>
        ))}
      </div>
    </div>
  );
}
