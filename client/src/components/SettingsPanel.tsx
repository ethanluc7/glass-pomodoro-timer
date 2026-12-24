import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useSettings } from "../context/SettingsContext";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

function NumberInput({ label, value, onChange, min = 1, max = 120, suffix = "min" }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          aria-label={label}
          value={value}
          onChange={(e) => { const n = parseInt(e.target.value, 10); if (!isNaN(n) && n >= min && n <= max) onChange(n); }}
          min={min} max={max}
        />
        <span className="text-xs text-white/80 w-14">{suffix}</span>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        className={`w-11 h-6 rounded-full shrink-0 p-1 ${checked ? "bg-white" : "bg-white/20"}`}
        onClick={() => onChange(!checked)}
      >
        <span className={`block w-4 h-4 rounded-full ${checked ? "ml-auto bg-slate-700" : "bg-white"}`} />
      </button>
    </div>
  );
}

export default function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { settings, updateSettings } = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog ref={dialog} className="glass-card settings" aria-label="Settings"
      onCancel={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="p-5 sm:p-7">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Settings</h2>
          <button className="icon-button -mr-2" aria-label="Close settings" onClick={onClose}><X size={21} /></button>
        </div>
        <section>
          <h3>Duration</h3>
          <NumberInput label="Focus" value={Math.round(settings.focusDuration / 60)} onChange={(v) => updateSettings({ focusDuration: v * 60 })} />
          <NumberInput label="Short break" value={Math.round(settings.shortBreakDuration / 60)} onChange={(v) => updateSettings({ shortBreakDuration: v * 60 })} />
          <NumberInput label="Long break" value={Math.round(settings.longBreakDuration / 60)} onChange={(v) => updateSettings({ longBreakDuration: v * 60 })} />
          <NumberInput label="Long break every" value={settings.longBreakInterval} onChange={(v) => updateSettings({ longBreakInterval: v })} min={2} max={10} suffix="sessions" />
        </section>
        <section>
          <h3>Auto-start</h3>
          <Toggle label="Start breaks automatically" checked={settings.autoStartBreak} onChange={(v) => updateSettings({ autoStartBreak: v })} />
          <Toggle label="Start focus automatically" checked={settings.autoStartFocus} onChange={(v) => updateSettings({ autoStartFocus: v })} />
        </section>
        <section>
          <h3>Sound</h3>
          <Toggle label="Mute" checked={settings.muted} onChange={(v) => updateSettings({ muted: v })} />
          {!settings.muted && (
            <label className="flex items-center justify-between">
              Volume
              <input type="range" className="accent-white" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => updateSettings({ volume: parseFloat(e.target.value) })} />
            </label>
          )}
        </section>
      </div>
    </dialog>
  );
}
