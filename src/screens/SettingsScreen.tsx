import type { ReactNode } from "react";
import { GlassButton } from "../components/GlassButton";
import { GlassCard } from "../components/GlassCard";
import { useAppStore } from "../store/useAppStore";
import type { AppSettings } from "../services/types";

export function SettingsScreen() {
  const settings = useAppStore((state) => state.settings);
  const system = useAppStore((state) => state.system);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const setOverlay = useAppStore((state) => state.setOverlay);
  const exportLogs = useAppStore((state) => state.exportLogs);

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--faint)]">( 06 ) — Settings</p>
        <h2 className="mt-3 text-4xl font-medium tracking-tight">Impostazioni</h2>
      </div>
      <Group title="Generale">
        <Toggle label="Avvia con Windows" checked={settings.startWithWindows} onChange={(startWithWindows) => void updateSettings({ startWithWindows })} />
        <Toggle label="Riduci nell’area di notifica" checked={settings.minimizeToTray} onChange={(minimizeToTray) => void updateSettings({ minimizeToTray })} />
        <Toggle label="Notifiche" checked={settings.notifications} onChange={(notifications) => void updateSettings({ notifications })} />
        <Toggle label="Controlla aggiornamenti su GitHub" checked={settings.checkForUpdates} onChange={(checkForUpdates) => void updateSettings({ checkForUpdates })} />
        <Row label="Tema">
          <div className="flex gap-2">
            {(["dark", "light"] as AppSettings["theme"][]).map((theme) => (
              <GlassButton
                key={theme}
                variant={settings.theme === theme ? "primary" : "secondary"}
                onClick={() => void updateSettings({ theme })}
              >
                {theme === "dark" ? "scuro" : "chiaro"}
              </GlassButton>
            ))}
          </div>
        </Row>
      </Group>
      <Group title="Ottimizzazione">
        <Toggle label="Crea backup automaticamente" checked={settings.createBackupAutomatically} onChange={(createBackupAutomatically) => void updateSettings({ createBackupAutomatically })} />
        <Toggle label="Chiedi prima di applicare modifiche" checked={settings.askBeforeApplying} onChange={(askBeforeApplying) => void updateSettings({ askBeforeApplying })} />
        <Toggle label="Modalità sicura" checked={settings.safeMode} onChange={(safeMode) => void updateSettings({ safeMode })} />
        {system && !system.isElevated && !system.isDev ? (
          <div className="flex items-center justify-between gap-4">
            <div>
              <p>Permesso Windows</p>
              <p className="mt-1 text-sm text-[color:var(--muted)]">Serve per GPU scheduling e gestione file.</p>
            </div>
            <GlassButton onClick={() => setOverlay("elevation")}>Autorizza</GlassButton>
          </div>
        ) : null}
      </Group>
      <Group title="Avanzate">
        <Toggle label="Modalità sviluppatore" checked={settings.developerMode} onChange={(developerMode) => void updateSettings({ developerMode })} />
        <Toggle label="Mostra dettagli tecnici" checked={settings.showTechnicalDetails} onChange={(showTechnicalDetails) => void updateSettings({ showTechnicalDetails })} />
        <GlassButton variant="secondary" onClick={() => void exportLogs()}>
          Esporta log
        </GlassButton>
      </Group>
      <p className="text-center text-xs text-[color:var(--faint)]">OpenBX {__APP_VERSION__}</p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <GlassCard>
      <h3 className="text-sm uppercase tracking-[0.16em] text-[color:var(--faint)]">{title}</h3>
      <div className="mt-4 space-y-4">{children}</div>
    </GlassCard>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button className="flex w-full items-center justify-between text-left" onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <span className={`h-6 w-11 rounded-full p-0.5 transition ${checked ? "bg-cream" : "bg-ink/20 ring-1 ring-inset ring-ink/25"}`}>
        <span className={`block h-5 w-5 rounded-full bg-canvas transition ${checked ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      {children}
    </div>
  );
}
