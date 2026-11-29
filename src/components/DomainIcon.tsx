import {
  BrainCircuit,
  CalendarDays,
  Code2,
  Compass,
  Cpu,
  GraduationCap,
  Lightbulb,
  Network,
} from 'lucide-react';

export function DomainIcon({ name, className = 'w-6 h-6' }: { name: string; className?: string }) {
  switch (name) {
    case 'BrainCircuit':
      return <BrainCircuit className={className} aria-hidden="true" />;
    case 'Compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'GraduationCap':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'Code2':
      return <Code2 className={className} aria-hidden="true" />;
    case 'Lightbulb':
      return <Lightbulb className={className} aria-hidden="true" />;
    case 'Network':
      return <Network className={className} aria-hidden="true" />;
    case 'CalendarDays':
      return <CalendarDays className={className} aria-hidden="true" />;
    default:
      return <Cpu className={className} aria-hidden="true" />;
  }
}
