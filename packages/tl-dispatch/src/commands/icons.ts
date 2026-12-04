// The app's icons, each named by what it means, so one line here re-points a meaning across the
// app. Only this file imports lucide-react (the layering test's library-owners rule).

// The UI package's group header draws these too, so they change in @legion/ui/lib/icons.
export { FoldClosedIcon, FoldOpenIcon } from "@legion/ui/lib/icons";
export type { LucideIcon as IconComponent } from "lucide-react";

// By the glyph, so the meanings that share one sit together.
export {
  ArrowRightIcon as OpenRowIcon,
  BotIcon as AgentIcon,
  CheckCheckIcon as AnsweredIcon,
  CheckCheckIcon as MarkAllReadIcon,
  CheckIcon as ApprovalKindIcon,
  ChevronDownIcon as NextRowIcon,
  ChevronLeftIcon as BackIcon,
  ChevronsDownIcon as ShowMoreIcon,
  ChevronsUpDownIcon as SwitcherIcon,
  ChevronUpIcon as PreviousRowIcon,
  CircleAlertIcon as ErrorIcon,
  CircleHelpIcon as QuestionKindIcon,
  DiamondIcon as DecisionKindIcon,
  EyeIcon as PeekInboxIcon,
  FileTextIcon as DocumentsIcon,
  FlagIcon as FlagsIcon,
  FolderIcon as ProjectIcon,
  FunnelXIcon as ClearFiltersIcon,
  HashIcon as CopyKeyIcon,
  InboxIcon,
  KeyboardIcon as ShortcutsIcon,
  KeyRoundIcon as MachineLoginsIcon,
  LinkIcon as CopyReferenceIcon,
  ListFilterIcon as FilterIcon,
  ListOrderedIcon as PrioritiesIcon,
  LogOutIcon as SignOutIcon,
  MenuIcon as NavigationPanelIcon,
  PackageCheckIcon as DeliveryIcon,
  PanelLeftIcon as SidebarIcon,
  PanelRightIcon as MarginIcon,
  PinIcon as PinnedIcon,
  PlusIcon as CreateIcon,
  ReplyIcon as ReplyKindIcon,
  SearchIcon,
  ServerIcon as MachinesIcon,
  SettingsIcon,
  SlidersHorizontalIcon as DisplayIcon,
  SparklesIcon as AgentKindIcon,
  UserIcon as PersonIcon,
  WorkflowIcon as PipelineIcon,
  XIcon as CloseIcon,
} from "lucide-react";
