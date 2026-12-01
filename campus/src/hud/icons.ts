import { BookOpen, Bot, Brain, Building2, Compass, Database, Dices, Gamepad2, Globe, House, Magnet, Network, Presentation, Radar, Server, SquareParking, Trophy, Wrench, type LucideIcon } from 'lucide-react';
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
  Globe,
  Brain,
  Server,
  Wrench,
  House,
  Database,
  Dices,
  BookOpen,
  Presentation,
};
