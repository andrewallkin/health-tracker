import type { AppSection } from "../../types/health";
import { ActivityPulseIcon, ScaleIcon, UtensilsIcon } from "../shared/Icons";

interface HomeFooterProps {
  active: AppSection;
  onChange: (section: AppSection) => void;
}

const SECTIONS: {
  id: AppSection;
  label: string;
  Icon: typeof UtensilsIcon;
}[] = [
  { id: "food", label: "Food", Icon: UtensilsIcon },
  { id: "activity", label: "Activity", Icon: ActivityPulseIcon },
  { id: "check-in", label: "Check-in", Icon: ScaleIcon },
];

export function HomeFooter({ active, onChange }: HomeFooterProps) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-[#0b0d10]/95 backdrop-blur-md lg:hidden">
      <nav
        aria-label="App sections"
        className="mx-auto grid max-w-[640px] grid-cols-3 pb-[env(safe-area-inset-bottom)]"
      >
        {SECTIONS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-3 transition ${
                isActive ? "text-whoop-teal" : "text-[#6b7380] hover:text-[#b4bcc8]"
              }`}
            >
              {isActive && (
                <span className="absolute inset-x-6 top-0 h-[2px] rounded-full bg-whoop-teal shadow-[0_0_8px_#00f19f]" />
              )}
              <Icon size={20} />
              <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
