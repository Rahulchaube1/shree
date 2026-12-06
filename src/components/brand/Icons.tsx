import { forwardRef, type SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
function paperIcon(name: string) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function PaperIcon(
    { size = 24, className = '', ...props },
    ref,
  ) {
    return (
      <svg
        ref={ref}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden={props['aria-label'] ? undefined : true}
        focusable="false"
        className={'q-paper-icon ' + className}
        {...props}
      >
        <image
          href={'/brand/qknows/icons/' + name + '.webp'}
          width="24"
          height="24"
        />
      </svg>
    );
  });
  Icon.displayName = name;
  return Icon;
}
export const MessageSquareText = paperIcon('MessageSquareText');
export const Compass = paperIcon('Compass');
export const LineChart = paperIcon('LineChart');
export const Layers = paperIcon('Layers');
export const Clapperboard = paperIcon('Clapperboard');
export const Clock4 = paperIcon('Clock4');
export const FileText = paperIcon('FileText');
export const Library = paperIcon('Library');
export const Search = paperIcon('Search');
export const Settings = paperIcon('Settings');
export const PanelLeftClose = paperIcon('PanelLeftClose');
export const PanelLeftOpen = paperIcon('PanelLeftOpen');
export const Plus = paperIcon('Plus');
export const Bookmark = paperIcon('Bookmark');
export const BookOpen = paperIcon('BookOpen');
export const Globe = paperIcon('Globe');
export const Paperclip = paperIcon('Paperclip');
export const Mic = paperIcon('Mic');
export const MicOff = paperIcon('MicOff');
export const Volume2 = paperIcon('Volume2');
export const Image = paperIcon('Image');
export const ImagesIcon = paperIcon('ImagesIcon');
export const VideoIcon = paperIcon('VideoIcon');
export const Film = paperIcon('Film');
export const Pencil = paperIcon('Pencil');
export const PenLine = paperIcon('PenLine');
export const Edit3 = paperIcon('Edit3');
export const Copy = paperIcon('Copy');
export const Save = paperIcon('Save');
export const Download = paperIcon('Download');
export const Share2 = paperIcon('Share2');
export const Printer = paperIcon('Printer');
export const ArrowLeft = paperIcon('ArrowLeft');
export const ArrowRight = paperIcon('ArrowRight');
export const ArrowUp = paperIcon('ArrowUp');
export const ArrowUpRight = paperIcon('ArrowUpRight');
export const ArrowDownRight = paperIcon('ArrowDownRight');
export const ChevronDown = paperIcon('ChevronDown');
export const ChevronLeft = paperIcon('ChevronLeft');
export const ChevronRight = paperIcon('ChevronRight');
export const Check = paperIcon('Check');
export const PlusIcon = paperIcon('PlusIcon');
export const Minus = paperIcon('Minus');
export const X = paperIcon('X');
export const RefreshCw = paperIcon('RefreshCw');
export const RotateCcw = paperIcon('RotateCcw');
export const Maximize2 = paperIcon('Maximize2');
export const ExternalLink = paperIcon('ExternalLink');
export const Atom = paperIcon('Atom');
export const BookOpenCheck = paperIcon('BookOpenCheck');
export const BookOpenText = paperIcon('BookOpenText');
export const BrainCog = paperIcon('BrainCog');
export const Calculator = paperIcon('Calculator');
export const Code2 = paperIcon('Code2');
export const Eye = paperIcon('Eye');
export const EyeOff = paperIcon('EyeOff');
export const File = paperIcon('File');
export const FileBadge2 = paperIcon('FileBadge2');
export const FileDown = paperIcon('FileDown');
export const GitBranch = paperIcon('GitBranch');
export const GraduationCap = paperIcon('GraduationCap');
export const KeyRound = paperIcon('KeyRound');
export const Landmark = paperIcon('Landmark');
export const Link2 = paperIcon('Link2');
export const AlertCircle = paperIcon('AlertCircle');
export const AlertTriangle = paperIcon('AlertTriangle');
export const CheckCircle2 = paperIcon('CheckCircle2');
export const Clock = paperIcon('Clock');
export const ClockIcon = paperIcon('ClockIcon');
export const CloudSun = paperIcon('CloudSun');
export const Droplets = paperIcon('Droplets');
export const Equal = paperIcon('Equal');
export const Gauge = paperIcon('Gauge');
export const Globe2 = paperIcon('Globe2');
export const Globe2Icon = paperIcon('Globe2Icon');
export const HelpCircle = paperIcon('HelpCircle');
export const ListPlus = paperIcon('ListPlus');
export const Loader2 = paperIcon('Loader2');
export const LoaderCircle = paperIcon('LoaderCircle');
export const MessagesSquare = paperIcon('MessagesSquare');
export const Moon = paperIcon('Moon');
export const PauseCircle = paperIcon('PauseCircle');
export const Play = paperIcon('Play');
export const PlayCircle = paperIcon('PlayCircle');
export const Plug2 = paperIcon('Plug2');
export const Quote = paperIcon('Quote');
export const ShieldCheck = paperIcon('ShieldCheck');
export const Sliders = paperIcon('Sliders');
export const Sparkles = paperIcon('Sparkles');
export const StopCircle = paperIcon('StopCircle');
export const Sun = paperIcon('Sun');
export const Swords = paperIcon('Swords');
export const ToggleRight = paperIcon('ToggleRight');
export const Trash2 = paperIcon('Trash2');
export const TrendingUp = paperIcon('TrendingUp');
export const WandSparkles = paperIcon('WandSparkles');
export const Wind = paperIcon('Wind');
export const XCircle = paperIcon('XCircle');
export const Markets = paperIcon('Markets');
export const Screener = paperIcon('Screener');
export const Watchlists = paperIcon('Watchlists');
export const Portfolio = paperIcon('Portfolio');
export const Earnings = paperIcon('Earnings');
export const News = paperIcon('News');
export const Forecasts = paperIcon('Forecasts');
export const Sectors = paperIcon('Sectors');
export const Economy = paperIcon('Economy');
export const Resources = paperIcon('Resources');
export const Compare = paperIcon('Compare');
export const Financials = paperIcon('Financials');
export const Filings = paperIcon('Filings');
export const Exposure = paperIcon('Exposure');

export const Newspaper = paperIcon('Newspaper');
export const ShoppingBag = paperIcon('ShoppingBag');
export const MapPin = paperIcon('MapPin');
export const ShortVideo = paperIcon('ShortVideo');
