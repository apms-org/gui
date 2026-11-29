import type * as React from 'react';

export type IconName = 'brand-android' | 'brand-apple' | 'brand-linux' | 'brand-windows' | 'activity' | 'archive' | 'arrow-left' | 'arrow-right' | 'arrow-up-down' | 'arrow-up-right' | 'at-sign' | 'award' | 'badge-check' | 'bell' | 'book-open' | 'bot' | 'building-2' | 'calendar' | 'check' | 'check-check' | 'chevron-down' | 'chevron-left' | 'chevron-right' | 'chevron-up' | 'chevrons-up-down' | 'circle-alert' | 'circle-check' | 'circle-dot' | 'circle-help' | 'circle-pause' | 'circle-x' | 'clock' | 'cloud' | 'cloud-check' | 'cloud-off' | 'cloud-upload' | 'command' | 'contact' | 'container' | 'copy' | 'copy-plus' | 'cpu' | 'credit-card' | 'dices' | 'download' | 'ellipsis' | 'ellipsis-vertical' | 'eraser' | 'external-link' | 'eye' | 'eye-off' | 'file' | 'file-archive' | 'file-down' | 'file-key' | 'file-lock-2' | 'file-text' | 'file-up' | 'files' | 'filter' | 'fingerprint' | 'folder' | 'folder-open' | 'folder-plus' | 'gauge' | 'git-branch' | 'git-commit-horizontal' | 'globe' | 'globe-lock' | 'hard-drive' | 'hash' | 'heart-pulse' | 'history' | 'house' | 'id-card' | 'image' | 'info' | 'key' | 'key-round' | 'key-square' | 'keyboard' | 'landmark' | 'laptop' | 'layers' | 'layout-grid' | 'life-buoy' | 'link-2' | 'list' | 'list-filter' | 'lock' | 'lock-keyhole' | 'lock-open' | 'log-in' | 'log-out' | 'mail' | 'map-pin' | 'maximize-2' | 'mcp' | 'minus' | 'monitor' | 'moon' | 'mouse-pointer-click' | 'music' | 'network' | 'package' | 'palette' | 'panel-left' | 'pencil' | 'phone' | 'pill' | 'plane' | 'plug' | 'plus' | 'power' | 'puzzle' | 'qr-code' | 'radar' | 'refresh-ccw' | 'refresh-cw' | 'rotate-ccw' | 'rotate-cw' | 'save' | 'scale' | 'scroll-text' | 'search' | 'send' | 'server' | 'settings' | 'shield' | 'shield-alert' | 'shield-check' | 'shield-off' | 'ship-wheel' | 'sliders-horizontal' | 'smartphone' | 'sparkles' | 'square-pen' | 'star' | 'sticky-note' | 'store' | 'sun' | 'tag' | 'terminal' | 'terminal-square' | 'ticket' | 'timer' | 'trash' | 'trash-2' | 'triangle-alert' | 'undo-2' | 'unlink' | 'upload' | 'user' | 'user-round' | 'users' | 'video' | 'webhook' | 'wifi' | 'workflow' | 'x' | 'zap';
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface IconProps { name: IconName; size?: number; strokeWidth?: number; filled?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare function Icon(props: IconProps): React.ReactElement | null;

export interface MarkProps { size?: number; tile?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare function Mark(props: MarkProps): React.ReactElement;

export interface SpinnerProps { size?: number }
export declare function Spinner(props: SpinnerProps): React.ReactElement;

export interface KbdProps { keys?: string[]; children?: string; className?: string }
export declare function Kbd(props: KbdProps): React.ReactElement;
export interface CommandProps { cmd: string; prompt?: string; block?: boolean; label?: string; onCopy?: (cmd: string) => void; className?: string }
export declare function Command(props: CommandProps): React.ReactElement | null;

export interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'link'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; iconRight?: IconName; kbd?: string | string[]; loading?: boolean; block?: boolean; href?: string; type?: 'button' | 'submit' | 'reset' }
export declare const Button: React.ForwardRefExoticComponent<ButtonProps & React.RefAttributes<HTMLButtonElement | HTMLAnchorElement>>;

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { icon: IconName; label: string; size?: 'xs' | 'sm' | 'md'; variant?: 'ghost' | 'secondary'; active?: boolean; filled?: boolean; tone?: 'success'; href?: string }
export declare const IconButton: React.ForwardRefExoticComponent<IconButtonProps & React.RefAttributes<HTMLButtonElement | HTMLAnchorElement>>;

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> { label?: string; hint?: React.ReactNode; hintTone?: 'warning' | 'danger'; icon?: IconName; trailing?: React.ReactNode; size?: 'sm' | 'md' | 'lg'; invalid?: boolean }
export declare const Input: React.ForwardRefExoticComponent<InputProps & React.RefAttributes<HTMLInputElement>>;

export interface PasswordInputProps { value?: string; defaultValue?: string; onChange?: (value: string, event: React.ChangeEvent<HTMLInputElement>) => void; onSubmit?: (value: string) => void; submitHref?: string; placeholder?: string; label?: string; invalid?: boolean; error?: string | null; hint?: string; busy?: boolean; /** Locks the field and the arrow without a spinner, e.g. while a wait after wrong passwords runs. */ disabled?: boolean; autoFocus?: boolean; shakeKey?: unknown; id?: string; className?: string; style?: React.CSSProperties }
export declare function PasswordInput(props: PasswordInputProps): React.ReactElement;

export interface SearchFieldProps extends Omit<InputProps, 'onChange' | 'icon' | 'trailing'> { value?: string; defaultValue?: string; onChange?: (value: string) => void; shortcut?: string[] | null }
export declare const SearchField: React.ForwardRefExoticComponent<SearchFieldProps & React.RefAttributes<HTMLInputElement>>;

export interface SwitchProps { checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; label?: string; disabled?: boolean; id?: string }
export declare function Switch(props: SwitchProps): React.ReactElement;

export interface SegmentOption { value: string; label: React.ReactNode; icon?: IconName; media?: React.ReactNode; disabled?: boolean; title?: string }
export interface SegmentedControlProps { options: Array<string | SegmentOption>; more?: Array<string | SegmentOption>; moreLabel?: string; moreWidth?: number; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string; className?: string }
export declare function SegmentedControl(props: SegmentedControlProps): React.ReactElement;

export interface BadgeProps { tone?: Tone; icon?: IconName; dot?: boolean; size?: 'sm' | 'md'; outline?: boolean; children?: React.ReactNode; className?: string }
export declare function Badge(props: BadgeProps): React.ReactElement;

export interface ItemIconProps { name?: string; letter?: string; icon?: IconName; src?: string; size?: 'sm' | 'md' | 'lg'; solid?: boolean; className?: string; style?: React.CSSProperties }
export declare function ItemIcon(props: ItemIconProps): React.ReactElement;

export interface NavItemProps { icon?: IconName; label: React.ReactNode; count?: React.ReactNode; badge?: { tone?: Tone; text: string } | null; /** A small status dot before the count or badge, for something to look at that isn't counted, e.g. unreviewed activity. */ dot?: boolean | Tone | { tone?: Tone; label?: string } | null; kbd?: string | string[]; active?: boolean; href?: string; onClick?: () => void; className?: string }
export declare function NavItem(props: NavItemProps): React.ReactElement;

export interface ItemRowProps { title: string; subtitle?: string; letter?: string; icon?: IconName; src?: string; time?: string; favorite?: boolean; alert?: 'warning' | 'danger'; mono?: boolean; active?: boolean; solid?: boolean; onClick?: () => void; href?: string; className?: string }
export declare function ItemRow(props: ItemRowProps): React.ReactElement;

export interface FieldGroupProps { children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function FieldGroup(props: FieldGroupProps): React.ReactElement;

export interface SecretFieldProps { label: string; icon?: IconName; value?: React.ReactNode; totp?: string; copyValue?: string; secret?: boolean; mono?: boolean; href?: string; reveal?: boolean; pinned?: boolean; copyable?: boolean; onCopy?: (label: string, value: string) => void; children?: React.ReactNode; extra?: React.ReactNode }
export declare function SecretField(props: SecretFieldProps): React.ReactElement;

export interface TotpCodeProps { secret?: string; code?: string; period?: number; digits?: number; size?: 'md' | 'lg'; onCode?: (code: string) => void; className?: string }
export declare function TotpCode(props: TotpCodeProps): React.ReactElement;

export interface StrengthMeterProps { score: 0 | 1 | 2 | 3 | 4; bits?: number; label?: string; detail?: string; className?: string }
export declare function StrengthMeter(props: StrengthMeterProps): React.ReactElement;

export interface ToastProps { title: string; description?: string | null; tone?: 'success' | 'neutral' | 'warning' | 'danger'; icon?: IconName; countdown?: number; onDone?: () => void; action?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function Toast(props: ToastProps): React.ReactElement;

export interface TooltipProps { label: React.ReactNode; kbd?: string | string[]; side?: 'top' | 'bottom' | 'left' | 'right'; delay?: number; children: React.ReactElement; className?: string }
export declare function Tooltip(props: TooltipProps): React.ReactElement;

export interface DialogProps { open?: boolean; onClose?: () => void; title?: React.ReactNode; description?: React.ReactNode; icon?: IconName; tone?: Tone; size?: 'sm' | 'md' | 'lg' | 'xl'; footer?: React.ReactNode; footerStart?: React.ReactNode; children?: React.ReactNode; layer?: 'portal' | 'contained' | 'none'; className?: string; bodyClassName?: string; autoFocus?: boolean }
export declare function Dialog(props: DialogProps): React.ReactElement | null;

export type MenuEntry = { label: React.ReactNode; icon?: IconName; media?: React.ReactNode; hint?: string; kbd?: string | string[]; danger?: boolean; disabled?: boolean; checked?: boolean; submenu?: boolean; onSelect?: () => void } | { separator: true } | { section: string } | null | false;
export interface MenuListProps { items: MenuEntry[]; onSelect?: (item: MenuEntry) => void; label?: string; autoFocus?: boolean; className?: string; style?: React.CSSProperties }
export declare function MenuList(props: MenuListProps): React.ReactElement;
export interface MenuProps { trigger: React.ReactElement; items: MenuEntry[]; align?: 'start' | 'end'; side?: 'top' | 'bottom'; width?: number; maxHeight?: number; open?: boolean; onOpenChange?: (open: boolean) => void; label?: string }
export declare function Menu(props: MenuProps): React.ReactElement;

export interface SelectOption { value: string; label: React.ReactNode }
export interface SelectProps { label?: React.ReactNode; hint?: React.ReactNode; options: Array<string | SelectOption>; value?: string; defaultValue?: string; onChange?: (value: string, event: React.ChangeEvent<HTMLSelectElement>) => void; size?: 'sm' | 'md' | 'lg'; icon?: IconName; id?: string; disabled?: boolean; ariaLabel?: string; className?: string; style?: React.CSSProperties }
export declare const Select: React.ForwardRefExoticComponent<SelectProps & React.RefAttributes<HTMLSelectElement>>;

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> { label?: React.ReactNode; hint?: React.ReactNode; invalid?: boolean; mono?: boolean }
export declare const Textarea: React.ForwardRefExoticComponent<TextareaProps & React.RefAttributes<HTMLTextAreaElement>>;

export interface CheckboxProps { checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; label?: React.ReactNode; description?: React.ReactNode; disabled?: boolean; id?: string }
export declare function Checkbox(props: CheckboxProps): React.ReactElement;

export interface TabItem { value: string; label: React.ReactNode; icon?: IconName; count?: number }
export interface TabsProps { items: Array<string | TabItem>; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string; className?: string }
export declare function Tabs(props: TabsProps): React.ReactElement;

export interface SliderProps { value?: number; defaultValue?: number; min?: number; max?: number; step?: number; onChange?: (value: number) => void; label?: string; id?: string; className?: string }
export declare function Slider(props: SliderProps): React.ReactElement;

export interface ProgressProps { value?: number; max?: number; tone?: 'success' | 'warning' | 'danger'; indeterminate?: boolean; label?: string; className?: string }
export declare function Progress(props: ProgressProps): React.ReactElement;

export interface CalloutProps { tone?: Tone; icon?: IconName; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }
export declare function Callout(props: CalloutProps): React.ReactElement;

export interface EmptyStateProps { icon?: IconName; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }
export declare function EmptyState(props: EmptyStateProps): React.ReactElement;

export interface SettingRowProps { title: React.ReactNode; description?: React.ReactNode; icon?: IconName; /** Replaces the icon tile, e.g. an `Avatar`. */ leading?: React.ReactNode; danger?: boolean; htmlFor?: string; children?: React.ReactNode; className?: string }
export declare function SettingRow(props: SettingRowProps): React.ReactElement;

export interface AvatarProps { /** A name or an email; gives the initials. */ name?: string; /** A photo (URL or data URL). Falls back to the initials if it fails to load. */ src?: string | null; size?: number; tone?: Tone; /** Read aloud; without it the avatar is decorative. */ label?: string; className?: string }
export declare function Avatar(props: AvatarProps): React.ReactElement;

export interface CommandItem { id?: string; label: string; hint?: string; icon?: IconName; tile?: { name?: string; icon?: IconName }; kbd?: string[]; keywords?: string; onSelect?: () => void }
export interface CommandGroup { label: string; items: CommandItem[]; limit?: number; idleLimit?: number }
export interface CommandMenuProps { open?: boolean; onClose?: () => void; groups: CommandGroup[]; placeholder?: string; layer?: 'portal' | 'contained' | 'none'; defaultQuery?: string }
export declare function CommandMenu(props: CommandMenuProps): React.ReactElement | null;

export interface FileDropFile { name: string; size?: number; detail?: React.ReactNode }
export interface FileDropProps { file?: FileDropFile | null; title?: React.ReactNode; hint?: React.ReactNode; icon?: IconName; busy?: boolean; disabled?: boolean; accept?: string; onChoose?: () => void; onDrop?: (file: File) => void; className?: string }
export declare function FileDrop(props: FileDropProps): React.ReactElement;

export interface StepItem { value: string; label: React.ReactNode }
export interface StepperProps { items: Array<string | StepItem>; value?: string; onChange?: (value: string) => void; label?: string; layout?: 'inline' | 'spread'; className?: string }
export declare function Stepper(props: StepperProps): React.ReactElement;

export interface StatItem { key?: string; label: React.ReactNode; value: React.ReactNode; tone?: Tone; icon?: IconName; active?: boolean; onClick?: () => void }
export interface StatGroupProps { items: StatItem[]; label?: string; className?: string }
export declare function StatGroup(props: StatGroupProps): React.ReactElement;

export interface CompareRow { key: string; label: React.ReactNode; left?: React.ReactNode; right?: React.ReactNode; secret?: boolean; mono?: boolean; kind?: 'same' | 'changed' | 'added' | 'removed' }
export interface CompareTableProps { columns?: { left: React.ReactNode; right: React.ReactNode }; rows: CompareRow[]; revealAll?: boolean; className?: string }
export declare function CompareTable(props: CompareTableProps): React.ReactElement;

export interface ChoiceGroupProps { value?: string; onChange?: (value: string) => void; label?: string; columns?: number; compact?: boolean; children?: React.ReactNode; className?: string }
export declare function ChoiceGroup(props: ChoiceGroupProps): React.ReactElement;
export interface ChoiceTileProps { value?: string; icon?: IconName; tile?: ItemIconProps; leading?: React.ReactNode; title: React.ReactNode; badge?: React.ReactNode; description?: React.ReactNode; meta?: React.ReactNode; trailing?: React.ReactNode; children?: React.ReactNode; selected?: boolean; disabled?: boolean; arrow?: boolean; variant?: 'tile' | 'list'; compact?: boolean; onSelect?: (value?: string) => void; onClick?: (value?: string) => void; className?: string }
export declare function ChoiceTile(props: ChoiceTileProps): React.ReactElement;

export interface ReviewRowProps { title: string; subtitle?: React.ReactNode; name?: string; letter?: string; icon?: IconName; src?: string; solid?: boolean; checked?: boolean; onCheck?: (checked: boolean) => void; disabled?: boolean; badges?: React.ReactNode; trailing?: React.ReactNode; tone?: 'warning' | 'danger'; expanded?: boolean; onToggle?: () => void; children?: React.ReactNode; className?: string }
export declare function ReviewRow(props: ReviewRowProps): React.ReactElement;

export interface HintProps { tone?: 'warning' | 'danger' | null; icon?: IconName; children?: React.ReactNode; className?: string }
export declare function Hint(props: HintProps): React.ReactElement;

export interface PageHeaderProps { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode; size?: 'md' | 'lg'; children?: React.ReactNode; className?: string }
export declare function PageHeader(props: PageHeaderProps): React.ReactElement;

export interface CardProps { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; footNote?: React.ReactNode; danger?: boolean; flush?: boolean; id?: string; children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function Card(props: CardProps): React.ReactElement;

export interface KeyValueListProps { children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function KeyValueList(props: KeyValueListProps): React.ReactElement;
export interface KeyValueProps { label: React.ReactNode; mono?: boolean; copy?: string | false; children?: React.ReactNode; className?: string }
export declare function KeyValue(props: KeyValueProps): React.ReactElement;

export interface StatusProps { tone?: Tone; pulse?: boolean; children?: React.ReactNode; className?: string }
export declare function Status(props: StatusProps): React.ReactElement;

export interface ChipProps { selected?: boolean; icon?: IconName; /** Shown after the label in tabular numerals, e.g. a filter's match count. */ count?: React.ReactNode; disabled?: boolean; onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void; title?: string; children?: React.ReactNode; className?: string }
export declare function Chip(props: ChipProps): React.ReactElement;

export interface CodeBlockProps { children: string; label?: React.ReactNode; copy?: string | boolean; wrap?: boolean; maxHeight?: number | string; className?: string }
export declare function CodeBlock(props: CodeBlockProps): React.ReactElement;

export interface StepListProps { items: React.ReactNode[]; className?: string }
export declare function StepList(props: StepListProps): React.ReactElement;

export interface MeterProps { value: number; max?: number; tone?: Tone; size?: number; stroke?: number; label?: React.ReactNode; sub?: React.ReactNode; className?: string }
export declare function Meter(props: MeterProps): React.ReactElement;

export interface TouchIdGlyphHandle { scan(): Promise<boolean>; tick(): Promise<boolean>; fail(): Promise<boolean>; dim(on: boolean): void; reset(): void; readonly el: HTMLSpanElement | null }
export interface TouchIdGlyphProps { size?: number; ridges?: boolean; native?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare const TouchIdGlyph: React.ForwardRefExoticComponent<TouchIdGlyphProps & React.RefAttributes<TouchIdGlyphHandle>>;

export interface ApprovalItem { icon?: IconName | React.ReactNode; name: React.ReactNode; type?: React.ReactNode }
export interface ApprovalRow { label: React.ReactNode; /** Leave out for a full-width row with a check, e.g. what an assistant may do. */ value?: React.ReactNode; secret?: boolean; badge?: { label: string; tone?: Tone } }
export interface ApprovalSheetProps { title: React.ReactNode; subtitle?: React.ReactNode; meta?: React.ReactNode | React.ReactNode[]; item?: ApprovalItem; rows?: ApprovalRow[]; touch?: React.ReactNode; caption?: React.ReactNode; captionTone?: 'neutral' | 'ok' | 'err'; approveLabel?: string; approveTone?: 'primary' | 'danger'; approveKbd?: string | string[]; approveDisabled?: boolean; approveHint?: React.ReactNode; rejectLabel?: string; rejectKbd?: string | string[] | null; onApprove?: () => void; onReject?: () => void; onClose?: () => void; busy?: boolean; leaving?: boolean; className?: string }
export declare function ApprovalSheet(props: ApprovalSheetProps): React.ReactElement;

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';
export interface SeverityProps { level?: SeverityLevel; icon?: IconName; size?: 'sm' | 'md'; /** Icon and word without the pill, for a column inside a row. */ plain?: boolean; /** The problem, e.g. "Reused password". Leave out to show the level's name. */ children?: React.ReactNode; className?: string }
export declare function Severity(props: SeverityProps): React.ReactElement;

export interface SparklineProps { values: number[]; min?: number; max?: number; width?: number; height?: number; stroke?: number; tone?: Tone; /** Read aloud, e.g. "Score went from 62 to 81 in 30 days". Without it the line is decorative. */ label?: string; className?: string }
export declare function Sparkline(props: SparklineProps): React.ReactElement | null;

export interface FindingIssue { key?: string; label: React.ReactNode; severity: SeverityLevel }
export interface FindingRowProps { title: string; subtitle?: React.ReactNode; name?: string; letter?: string; icon?: IconName; src?: string; solid?: boolean; issues?: FindingIssue[]; /** Score points regained by fixing every issue. */ impact?: number; dismissed?: boolean; active?: boolean; onClick?: () => void; className?: string }
export declare function FindingRow(props: FindingRowProps): React.ReactElement;

export interface FixStepProps { /** The step's number, 1 for the fix worth the most. */ n?: number; title: React.ReactNode; /** Score points regained by this fix. */ impact?: number; /** One sentence on why the fix matters. */ why?: React.ReactNode; /** Fills the number with `primary`. Give it to step 1 only. */ primary?: boolean; actions?: React.ReactNode; /** Usually a `ProblemList` of the problems this fix clears. */ children?: React.ReactNode; className?: string }
export declare function FixStep(props: FixStepProps): React.ReactElement;
export interface ProblemListProps { label?: string; children?: React.ReactNode; className?: string }
export declare function ProblemList(props: ProblemListProps): React.ReactElement;
export interface ProblemRowProps { severity?: SeverityLevel; title: React.ReactNode; detail?: React.ReactNode; /** Items for the row's ⋯ menu, e.g. Dismiss or Restore. */ menu?: MenuEntry[]; /** Names the ⋯ button. Defaults to "More for <title>". */ menuLabel?: string; dismissed?: boolean; /** Shown under the row, e.g. a form to dismiss it. */ children?: React.ReactNode; className?: string }
export declare function ProblemRow(props: ProblemRowProps): React.ReactElement;

export interface EventRowProps { severity?: SeverityLevel; icon?: IconName; title: React.ReactNode; body?: React.ReactNode; time?: string; source?: string; acknowledged?: boolean; action?: React.ReactNode; className?: string }
export declare function EventRow(props: EventRowProps): React.ReactElement;

export interface DrawerProps { open?: boolean; onClose?: () => void; title?: React.ReactNode; description?: React.ReactNode; icon?: IconName; tone?: Tone; /** The subject's logo, shown in an `ItemIcon` tile like its row. */ src?: string; /** Names the `ItemIcon` tile for its monogram. Defaults to the title. */ name?: string; /** Icon buttons in the head, before Close. */ actions?: React.ReactNode; /** A line under the title, on the left, e.g. "5 problems, 3 fixes". */ meta?: React.ReactNode; /** The same line, on the right. */ metaEnd?: React.ReactNode; width?: number; footer?: React.ReactNode; footerStart?: React.ReactNode; children?: React.ReactNode; layer?: 'portal' | 'contained' | 'none'; className?: string; bodyClassName?: string; autoFocus?: boolean }
export declare function Drawer(props: DrawerProps): React.ReactElement | null;

export type QRLevel = 'L' | 'M' | 'Q' | 'H';
export interface QRCodeProps { /** The text to encode, e.g. a link payload. Encoded as UTF-8 bytes. */ value: string; /** Width and height in px, quiet zone included. */ size?: number; /** Error correction. M by default. */ level?: QRLevel; /** Read aloud instead of the code, e.g. "QR code to link a device". */ label?: string; className?: string; style?: React.CSSProperties }
export declare function QRCode(props: QRCodeProps): React.ReactElement;
export interface ApprovalWordsProps { /** 4 words, as an array or one string split on spaces. */ words: string[] | string; size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }
export declare function ApprovalWords(props: ApprovalWordsProps): React.ReactElement;
export interface DeviceRowProps { name: React.ReactNode; /** pm's platform id: darwin, windows, linux, ios, android. Picks the icon and the label. */ platform?: string; /** After the platform, e.g. "Active 2m ago". */ detail?: React.ReactNode; current?: boolean; pending?: boolean; actions?: React.ReactNode; className?: string }
export declare function DeviceRow(props: DeviceRowProps): React.ReactElement;
export type SyncState = 'off' | 'idle' | 'syncing' | 'offline' | 'error' | 'pending' | 'password';
export interface SyncProgressProps { phase?: 'pull' | 'push'; done?: number; /** 0 when pm doesn't know yet: the bar runs indeterminate. */ total?: number; className?: string }
export declare function SyncProgress(props: SyncProgressProps): React.ReactElement;
/** "Receiving 120 of 480", "Sending 3 of 3", or "Receiving changes" when the total is unknown. */
export declare function syncProgressText(progress?: { phase?: 'pull' | 'push'; done?: number; total?: number } | null): string;
/** Initials for an avatar: "Maya Lee" → "ML", "maya.lee@example.com" → "ML". */
export declare function initials(name?: string): string;
export interface SyncStatusProps { state?: SyncState; /** `sm` (12px) for the sidebar, `md` (14px, the word in `text`) as a row title. */ size?: 'sm' | 'md'; /** After the word, e.g. "2m ago". */ detail?: React.ReactNode; /** Replaces the state's word. */ children?: React.ReactNode; /** Makes it a quiet button, for the sidebar. */ onClick?: () => void; title?: string; className?: string }
export declare function SyncStatus(props: SyncStatusProps): React.ReactElement;
/** Encodes text as a QR code: rows of modules, true = dark. */
export declare function qr(text: string, level?: QRLevel): boolean[][];
export declare function platformInfo(platform?: string): { icon: IconName; label: string };

export declare function totp(secret: string, period?: number, digits?: number, at?: number): Promise<string>;
export declare function copyText(text: string): Promise<void>;

declare global {
  interface Window {
    APM: { Icon: typeof Icon; Mark: typeof Mark; Spinner: typeof Spinner; Kbd: typeof Kbd; Command: typeof Command; Button: typeof Button; IconButton: typeof IconButton; Tooltip: typeof Tooltip; Input: typeof Input; PasswordInput: typeof PasswordInput; SearchField: typeof SearchField; Select: typeof Select; Textarea: typeof Textarea; Checkbox: typeof Checkbox; Switch: typeof Switch; SegmentedControl: typeof SegmentedControl; Tabs: typeof Tabs; Slider: typeof Slider; Badge: typeof Badge; ItemIcon: typeof ItemIcon; Avatar: typeof Avatar; NavItem: typeof NavItem; ItemRow: typeof ItemRow; FieldGroup: typeof FieldGroup; SecretField: typeof SecretField; SettingRow: typeof SettingRow; TotpCode: typeof TotpCode; StrengthMeter: typeof StrengthMeter; Progress: typeof Progress; Callout: typeof Callout; EmptyState: typeof EmptyState; Toast: typeof Toast; Dialog: typeof Dialog; Menu: typeof Menu; MenuList: typeof MenuList; CommandMenu: typeof CommandMenu; FileDrop: typeof FileDrop; Stepper: typeof Stepper; StatGroup: typeof StatGroup; CompareTable: typeof CompareTable; ChoiceGroup: typeof ChoiceGroup; ChoiceTile: typeof ChoiceTile; ReviewRow: typeof ReviewRow; Hint: typeof Hint; PageHeader: typeof PageHeader; Card: typeof Card; KeyValueList: typeof KeyValueList; KeyValue: typeof KeyValue; Status: typeof Status; Chip: typeof Chip; CodeBlock: typeof CodeBlock; StepList: typeof StepList; Meter: typeof Meter; TouchIdGlyph: typeof TouchIdGlyph; ApprovalSheet: typeof ApprovalSheet; Drawer: typeof Drawer; Severity: typeof Severity; FindingRow: typeof FindingRow; FixStep: typeof FixStep; ProblemList: typeof ProblemList; ProblemRow: typeof ProblemRow; EventRow: typeof EventRow; Sparkline: typeof Sparkline; QRCode: typeof QRCode; ApprovalWords: typeof ApprovalWords; DeviceRow: typeof DeviceRow; SyncStatus: typeof SyncStatus; SyncProgress: typeof SyncProgress; syncProgressText: typeof syncProgressText; initials: typeof initials; icons: IconName[]; totp: typeof totp; copyText: typeof copyText; qr: typeof qr; platformInfo: typeof platformInfo };
  }
}
