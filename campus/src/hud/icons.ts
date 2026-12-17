import { Bot, Building2, Compass, Gamepad2, Library, Magnet, Network, Radar, SquareParking, Trophy, type LucideIcon } from 'lucide-react';
import type { IconName } from '@/data/types';

export const ICONS: Record<IconName, LucideIcon> = {
  Radar,
  Bot,
  Magnet,
  ParkingSquare: SquareParking,
  Compass,
  Trophy,
  Network,
  Gamepad2,
  Building2,
  Library,
};
