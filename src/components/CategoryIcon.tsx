import {
  AppWindow,
  AtSign,
  Bot,
  Boxes,
  Cloud,
  Gamepad2,
  GraduationCap,
  KeyRound,
  Network,
  Palette,
  Tv,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "ai-subscription": Bot,
  "ai-api": KeyRound,
  streaming: Tv,
  software: AppWindow,
  cloud: Cloud,
  network: Network,
  game: Gamepad2,
  account: AtSign,
  learning: GraduationCap,
  design: Palette,
};

export function CategoryIcon({ id, size = 18, className }: { id: string; size?: number; className?: string }) {
  const Icon = ICONS[id] ?? Boxes;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
