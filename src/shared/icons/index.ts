/**
 * The app's one icon set: Lucide glyphs, exported under the Ant Design icon
 * names the code already uses, so a page only changes its import path.
 *
 * Each icon renders like an Ant icon (a `span.anticon` sized at 1em that
 * inherits the text colour), so antd components and existing `.anticon` CSS
 * size and colour it as before. `spin` and `rotate` work as they did.
 *
 * Lucide ships no brand logos, so the three operating-system marks are
 * re-exported from @ant-design/icons. antd's own components (select arrows,
 * close buttons, pagination) keep their built-in icons.
 */
import {
  Archive,
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpNarrowWide,
  Ban,
  Bell,
  Blocks,
  Box,
  BrushCleaning,
  Bug,
  Calculator,
  Calendar,
  ChartColumn,
  ChartLine,
  ChartPie,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  CircleHelp,
  CircleMinus,
  CircleX,
  ClipboardCheck,
  Clock,
  CloudDownload,
  CloudUpload,
  Copy,
  CornerUpLeft,
  Database,
  Download,
  EllipsisVertical,
  Expand,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  FileCheck,
  FileClock,
  FileDiff,
  FileImage,
  FileLock,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  FolderKanban,
  Funnel,
  Gift,
  Globe,
  Grid2x2Plus,
  Grid3x3,
  HardDrive,
  Headset,
  History,
  Hourglass,
  House,
  Inbox,
  Info,
  Key,
  Landmark,
  Laptop,
  Layers,
  LayoutGrid,
  Link,
  List,
  ListOrdered,
  LoaderCircle,
  Lock,
  LockOpen,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  Minus,
  Monitor,
  Network,
  PanelsTopLeft,
  Paperclip,
  Pencil,
  Plug,
  Plus,
  Power,
  Printer,
  Radar,
  Redo2,
  RefreshCw,
  RotateCw,
  Save,
  ScrollText,
  Search,
  Send,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Siren,
  SquareCheck,
  Star,
  Store,
  Table,
  Tag,
  Tags,
  Timer,
  Trash2,
  TriangleAlert,
  Trophy,
  Undo2,
  Unplug,
  Upload,
  User,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  Workflow,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  Shrink,
} from 'lucide-react';
import { createIcon } from './createIcon';

export type { AppIconProps } from './createIcon';
export { AppleOutlined, LinuxOutlined, WindowsOutlined } from '@ant-design/icons';

export const PlusOutlined = createIcon(Plus, 'plus');
export const DeleteOutlined = createIcon(Trash2, 'delete');
export const ClockCircleOutlined = createIcon(Clock, 'clock-circle');
export const ReloadOutlined = createIcon(RotateCw, 'reload');
export const InboxOutlined = createIcon(Inbox, 'inbox');
export const CalendarOutlined = createIcon(Calendar, 'calendar');
export const DesktopOutlined = createIcon(Monitor, 'desktop');
export const CheckCircleOutlined = createIcon(CircleCheck, 'check-circle');
export const EditOutlined = createIcon(Pencil, 'edit');
export const StopOutlined = createIcon(Ban, 'stop');
export const PaperClipOutlined = createIcon(Paperclip, 'paper-clip');
export const CloseOutlined = createIcon(X, 'close');
export const InfoCircleOutlined = createIcon(Info, 'info-circle');
export const SwapOutlined = createIcon(ArrowLeftRight, 'swap');
export const LinkOutlined = createIcon(Link, 'link');
export const ExclamationCircleFilled = createIcon(CircleAlert, 'exclamation-circle');
export const DownloadOutlined = createIcon(Download, 'download');
export const BellOutlined = createIcon(Bell, 'bell');
export const TeamOutlined = createIcon(Users, 'team');
export const SearchOutlined = createIcon(Search, 'search');
export const LockOutlined = createIcon(Lock, 'lock');
export const ExportOutlined = createIcon(ExternalLink, 'export');
export const CheckCircleFilled = createIcon(CircleCheck, 'check-circle');
export const UnlockOutlined = createIcon(LockOpen, 'unlock');
export const ToolOutlined = createIcon(Wrench, 'tool');
export const SettingOutlined = createIcon(Settings, 'setting');
export const ClearOutlined = createIcon(BrushCleaning, 'clear');
export const CheckOutlined = createIcon(Check, 'check');
export const LaptopOutlined = createIcon(Laptop, 'laptop');
export const HistoryOutlined = createIcon(History, 'history');
export const FieldTimeOutlined = createIcon(Timer, 'field-time');
export const WalletOutlined = createIcon(Wallet, 'wallet');
export const UserOutlined = createIcon(User, 'user');
export const DollarOutlined = createIcon(CircleDollarSign, 'dollar');
export const ApiOutlined = createIcon(Plug, 'api');
export const UploadOutlined = createIcon(Upload, 'upload');
export const ThunderboltOutlined = createIcon(Zap, 'thunderbolt');
export const TagOutlined = createIcon(Tag, 'tag');
export const RightOutlined = createIcon(ChevronRight, 'right');
export const LoadingOutlined = createIcon(LoaderCircle, 'loading', { spin: true });
export const EyeOutlined = createIcon(Eye, 'eye');
export const ExclamationCircleOutlined = createIcon(CircleAlert, 'exclamation-circle');
export const EnvironmentOutlined = createIcon(MapPin, 'environment');
export const DownOutlined = createIcon(ChevronDown, 'down');
export const CopyOutlined = createIcon(Copy, 'copy');
export const ArrowRightOutlined = createIcon(ArrowRight, 'arrow-right');
export const AppstoreOutlined = createIcon(LayoutGrid, 'appstore');
export const PieChartOutlined = createIcon(ChartPie, 'pie-chart');
export const ExperimentOutlined = createIcon(FlaskConical, 'experiment');
export const DatabaseOutlined = createIcon(Database, 'database');
export const BarChartOutlined = createIcon(ChartColumn, 'bar-chart');
export const UndoOutlined = createIcon(Undo2, 'undo');
export const StarOutlined = createIcon(Star, 'star');
export const ContainerOutlined = createIcon(Archive, 'container');
export const BuildOutlined = createIcon(Blocks, 'build');
export const BugOutlined = createIcon(Bug, 'bug');
export const ArrowLeftOutlined = createIcon(ArrowLeft, 'arrow-left');
export const ApartmentOutlined = createIcon(Network, 'apartment');
export const RadarChartOutlined = createIcon(Radar, 'radar-chart');
export const GlobalOutlined = createIcon(Globe, 'global');
export const CloudServerOutlined = createIcon(Server, 'cloud-server');
export const CloseCircleOutlined = createIcon(CircleX, 'close-circle');
export const CloseCircleFilled = createIcon(CircleX, 'close-circle');
export const BankOutlined = createIcon(Landmark, 'bank');
export const AlertOutlined = createIcon(Siren, 'alert');
export const WarningFilled = createIcon(TriangleAlert, 'warning');
export const TrophyOutlined = createIcon(Trophy, 'trophy');
export const TableOutlined = createIcon(Table, 'table');
export const StarFilled = createIcon(Star, 'star', { filled: true });
export const SkinOutlined = createIcon(Shirt, 'skin');
export const ShoppingCartOutlined = createIcon(ShoppingCart, 'shopping-cart');
export const SendOutlined = createIcon(Send, 'send');
export const SafetyCertificateOutlined = createIcon(ShieldCheck, 'safety-certificate');
export const QuestionCircleOutlined = createIcon(CircleHelp, 'question-circle');
export const PrinterOutlined = createIcon(Printer, 'printer');
export const MinusOutlined = createIcon(Minus, 'minus');
export const LogoutOutlined = createIcon(LogOut, 'logout');
export const LayoutOutlined = createIcon(PanelsTopLeft, 'layout');
export const KeyOutlined = createIcon(Key, 'key');
export const FileTextOutlined = createIcon(FileText, 'file-text');
export const FileProtectOutlined = createIcon(FileLock, 'file-protect');
export const FilePdfOutlined = createIcon(FileText, 'file-pdf');
export const FileExcelOutlined = createIcon(FileSpreadsheet, 'file-excel');
export const FileDoneOutlined = createIcon(FileCheck, 'file-done');
export const EyeInvisibleOutlined = createIcon(EyeOff, 'eye-invisible');
export const DisconnectOutlined = createIcon(Unplug, 'disconnect');
export const CustomerServiceOutlined = createIcon(Headset, 'customer-service');
export const WifiOutlined = createIcon(Wifi, 'wifi');
export const SortDescendingOutlined = createIcon(ArrowDownWideNarrow, 'sort-descending');
export const SortAscendingOutlined = createIcon(ArrowUpNarrowWide, 'sort-ascending');
export const AuditOutlined = createIcon(ClipboardCheck, 'audit');
export const ZoomOutOutlined = createIcon(ZoomOut, 'zoom-out');
export const ZoomInOutlined = createIcon(ZoomIn, 'zoom-in');
export const UserSwitchOutlined = createIcon(UserCog, 'user-switch');
export const UserAddOutlined = createIcon(UserPlus, 'user-add');
export const UpOutlined = createIcon(ChevronUp, 'up');
export const UnorderedListOutlined = createIcon(List, 'unordered-list');
export const TagsOutlined = createIcon(Tags, 'tags');
export const SyncOutlined = createIcon(RefreshCw, 'sync');
export const ShopOutlined = createIcon(Store, 'shop');
export const SaveOutlined = createIcon(Save, 'save');
export const SafetyOutlined = createIcon(Shield, 'safety');
export const RollbackOutlined = createIcon(CornerUpLeft, 'rollback');
export const RedoOutlined = createIcon(Redo2, 'redo');
export const ProjectOutlined = createIcon(FolderKanban, 'project');
export const ProfileOutlined = createIcon(ScrollText, 'profile');
export const PoweroffOutlined = createIcon(Power, 'poweroff');
export const OrderedListOutlined = createIcon(ListOrdered, 'ordered-list');
export const MoreOutlined = createIcon(EllipsisVertical, 'more');
export const MinusCircleOutlined = createIcon(CircleMinus, 'minus-circle');
export const MessageOutlined = createIcon(MessageSquare, 'message');
export const MenuOutlined = createIcon(Menu, 'menu');
export const LeftOutlined = createIcon(ChevronLeft, 'left');
export const InfoOutlined = createIcon(Info, 'info');
export const InfoCircleFilled = createIcon(Info, 'info-circle');
export const HourglassOutlined = createIcon(Hourglass, 'hourglass');
export const HomeOutlined = createIcon(House, 'home');
export const HeatMapOutlined = createIcon(Grid3x3, 'heat-map');
export const HddOutlined = createIcon(HardDrive, 'hdd');
export const GiftOutlined = createIcon(Gift, 'gift');
export const FundOutlined = createIcon(ChartLine, 'fund');
export const FilterOutlined = createIcon(Funnel, 'filter');
export const FilterFilled = createIcon(Funnel, 'filter', { filled: true });
export const FileSyncOutlined = createIcon(FileClock, 'file-sync');
export const FileOutlined = createIcon(File, 'file');
export const FileImageOutlined = createIcon(FileImage, 'file-image');
export const ExpandOutlined = createIcon(Expand, 'expand');
export const ShrinkOutlined = createIcon(Shrink, 'shrink');
export const DiffOutlined = createIcon(FileDiff, 'diff');
export const CommentOutlined = createIcon(MessageCircle, 'comment');
export const CodeSandboxOutlined = createIcon(Box, 'code-sandbox');
export const ClusterOutlined = createIcon(Workflow, 'cluster');
export const CloudUploadOutlined = createIcon(CloudUpload, 'cloud-upload');
export const CloudDownloadOutlined = createIcon(CloudDownload, 'cloud-download');
export const ClockCircleFilled = createIcon(Clock, 'clock-circle');
export const CheckSquareOutlined = createIcon(SquareCheck, 'check-square');
export const CalculatorOutlined = createIcon(Calculator, 'calculator');
export const BlockOutlined = createIcon(Layers, 'block');
export const BellFilled = createIcon(Bell, 'bell', { filled: true });
export const ArrowDownOutlined = createIcon(ArrowDown, 'arrow-down');
export const AppstoreAddOutlined = createIcon(Grid2x2Plus, 'appstore-add');
