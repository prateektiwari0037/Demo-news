import {
  Briefcase,
  Building2,
  CarFront,
  Clapperboard,
  Cpu,
  Flag,
  Flame,
  Globe2,
  GraduationCap,
  HeartPulse,
  Landmark,
  Leaf,
  Map,
  MapPin,
  MessageSquareQuote,
  Newspaper,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Trophy,
  Wheat,
} from 'lucide-react';

const categoryVisuals = [
  { terms: ['uttar pradesh', 'उत्तर प्रदेश'], icon: Landmark, color: 'text-amber-500', background: 'bg-amber-500/10' },
  { terms: ['agriculture', 'कृषि', 'खेती'], icon: Wheat, color: 'text-lime-500', background: 'bg-lime-500/10' },
  { terms: ['religion', 'culture', 'धर्म', 'संस्कृति'], icon: Flame, color: 'text-orange-500', background: 'bg-orange-500/10' },
  { terms: ['lifestyle', 'life style', 'जीवनशैली', 'जीवन शैली'], icon: Sparkles, color: 'text-pink-500', background: 'bg-pink-500/10' },
  { terms: ['environment', 'पर्यावरण'], icon: Leaf, color: 'text-emerald-500', background: 'bg-emerald-500/10' },
  { terms: ['opinion', 'विचार'], icon: MessageSquareQuote, color: 'text-violet-500', background: 'bg-violet-500/10' },
  { terms: ['automobile', 'automotive', 'ऑटोमोबाइल', 'वाहन'], icon: CarFront, color: 'text-slate-500', background: 'bg-slate-500/10' },
  { terms: ['local news', 'local', 'स्थानीय समाचार', 'स्थानीय'], icon: MapPin, color: 'text-red-500', background: 'bg-red-500/10' },
  { terms: ['state news', 'state', 'प्रदेश', 'राज्य'], icon: Map, color: 'text-blue-500', background: 'bg-blue-500/10' },
  { terms: ['india', 'भारत'], icon: Flag, color: 'text-orange-500', background: 'bg-orange-500/10' },
  { terms: ['national', 'राष्ट्रीय'], icon: Building2, color: 'text-emerald-600', background: 'bg-emerald-600/10' },
  { terms: ['international', 'अंतरराष्ट्रीय', 'अन्तरराष्ट्रीय'], icon: Globe2, color: 'text-sky-500', background: 'bg-sky-500/10' },
  { terms: ['world', 'विश्व', 'विदेश'], icon: Globe2, color: 'text-violet-500', background: 'bg-violet-500/10' },
  { terms: ['politic', 'राजनीति', 'राजनीत'], icon: Landmark, color: 'text-violet-500', background: 'bg-violet-500/10' },
  { terms: ['business', 'व्यापार', 'अर्थव्यवस्था'], icon: TrendingUp, color: 'text-emerald-500', background: 'bg-emerald-500/10' },
  { terms: ['sport', 'खेल', 'क्रिकेट'], icon: Trophy, color: 'text-orange-500', background: 'bg-orange-500/10' },
  { terms: ['education', 'शिक्षा'], icon: GraduationCap, color: 'text-blue-500', background: 'bg-blue-500/10' },
  { terms: ['entertainment', 'मनोरंजन', 'फिल्म'], icon: Clapperboard, color: 'text-pink-500', background: 'bg-pink-500/10' },
  { terms: ['employment', 'job', 'रोजगार', 'नौकरी'], icon: Briefcase, color: 'text-slate-500', background: 'bg-slate-500/10' },
  { terms: ['technology', 'tech', 'टेक्नोलॉजी', 'तकनीक'], icon: Cpu, color: 'text-cyan-500', background: 'bg-cyan-500/10' },
  { terms: ['health', 'स्वास्थ्य', 'चिकित्सा'], icon: HeartPulse, color: 'text-red-500', background: 'bg-red-500/10' },
  { terms: ['crime', 'अपराध'], icon: ShieldAlert, color: 'text-red-600', background: 'bg-red-600/10' },
];

export const getCategoryVisual = (category) => {
  const identity = `${category.slug || ''} ${category.name || ''} ${category.nameHindi || ''}`.toLowerCase();
  return categoryVisuals.find((visual) => visual.terms.some((term) => identity.includes(term))) || {
    icon: Newspaper,
    color: 'text-brand',
    background: 'bg-brand/10',
  };
};
