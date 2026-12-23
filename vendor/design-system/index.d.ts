import type * as React from 'react';

export type IconName = 'pause' | 'volume-2' | 'volume-x' | 'brand-android' | 'brand-apple' | 'brand-linux' | 'brand-windows' | 'activity' | 'archive' | 'arrow-down-a-z' | 'arrow-left' | 'arrow-right' | 'arrow-up-down' | 'arrow-up-right' | 'audio-lines' | 'at-sign' | 'award' | 'badge-check' | 'bell' | 'book-open' | 'bot' | 'building-2' | 'calendar' | 'check' | 'check-check' | 'chevron-down' | 'chevron-left' | 'chevron-right' | 'chevron-up' | 'chevrons-up-down' | 'circle-alert' | 'circle-check' | 'circle-dot' | 'circle-help' | 'circle-pause' | 'circle-x' | 'clock' | 'cloud' | 'cloud-check' | 'cloud-off' | 'cloud-upload' | 'command' | 'contact' | 'container' | 'copy' | 'copy-plus' | 'cpu' | 'credit-card' | 'dices' | 'download' | 'ellipsis' | 'ellipsis-vertical' | 'eraser' | 'external-link' | 'eye' | 'eye-off' | 'file' | 'file-archive' | 'file-down' | 'file-key' | 'file-lock-2' | 'file-text' | 'file-up' | 'files' | 'filter' | 'fingerprint' | 'folder' | 'folder-open' | 'folder-plus' | 'gauge' | 'git-branch' | 'git-commit-horizontal' | 'globe' | 'globe-lock' | 'hard-drive' | 'hash' | 'heart-pulse' | 'history' | 'house' | 'id-card' | 'image' | 'images' | 'info' | 'key' | 'key-round' | 'key-square' | 'keyboard' | 'landmark' | 'laptop' | 'layers' | 'layout-grid' | 'life-buoy' | 'link-2' | 'list' | 'list-filter' | 'lock' | 'lock-keyhole' | 'lock-open' | 'log-in' | 'log-out' | 'mail' | 'map-pin' | 'maximize-2' | 'mcp' | 'minus' | 'monitor' | 'moon' | 'mouse-pointer-click' | 'music' | 'network' | 'package' | 'palette' | 'panel-left' | 'pencil' | 'phone' | 'pill' | 'plane' | 'plug' | 'play' | 'plus' | 'power' | 'puzzle' | 'qr-code' | 'radar' | 'refresh-ccw' | 'refresh-cw' | 'rotate-ccw' | 'rotate-cw' | 'save' | 'scale' | 'scroll-text' | 'search' | 'send' | 'server' | 'settings' | 'shield' | 'shield-alert' | 'shield-check' | 'shield-off' | 'ship-wheel' | 'sliders-horizontal' | 'smartphone' | 'sparkles' | 'square-pen' | 'star' | 'sticky-note' | 'store' | 'sun' | 'tag' | 'terminal' | 'terminal-square' | 'ticket' | 'timer' | 'trash' | 'trash-2' | 'triangle-alert' | 'undo-2' | 'unlink' | 'upload' | 'user' | 'user-round' | 'users' | 'video' | 'webhook' | 'wifi' | 'workflow' | 'x' | 'zap' | 'zoom-in' | 'zoom-out';
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface IconProps { name: IconName; size?: number; strokeWidth?: number; filled?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare function Icon(props: IconProps): React.ReactElement | null;

export interface MarkProps { size?: number; tile?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare function Mark(props: MarkProps): React.ReactElement;

export interface SpinnerProps { size?: number; label?: React.ReactNode; block?: boolean; stacked?: boolean; className?: string }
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
export interface SegmentedControlProps { options: Array<string | SegmentOption>; more?: Array<string | SegmentOption>; moreLabel?: string; moreWidth?: number; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string; /** Icons alone; the labels become tooltips. */ iconOnly?: boolean; className?: string }
export declare function SegmentedControl(props: SegmentedControlProps): React.ReactElement;
/** What a native host is told about one segmented control. `index` is -1 when nothing in `options` is picked; `morePicked` is the picked `more` entry or -1; `moreShare` is the More segment's share of the width. */
export interface NativeSegmentSpec { options: Array<{ label: string; disabled: boolean }>; more: Array<{ label: string }>; moreLabel: string; index: number; morePicked: number; moreShare: number }
export interface NativeSegmentsAdapter { mount(el: HTMLElement, spec: NativeSegmentSpec, onPick: (index: number, fromMore: boolean) => void): { update(spec: NativeSegmentSpec): void; unmount(): void } }
/** Lets a host draw every SegmentedControl natively (the iPhone app, for Liquid Glass). Call before the first render; null turns it off. */
export declare function setNativeSegments(adapter: NativeSegmentsAdapter | null): void;

export interface BadgeProps { tone?: Tone; icon?: IconName; dot?: boolean; size?: 'sm' | 'md'; outline?: boolean; children?: React.ReactNode; className?: string }
export declare function Badge(props: BadgeProps): React.ReactElement;

export interface ItemIconProps { name?: string; letter?: string; icon?: IconName; src?: string; size?: 'sm' | 'md' | 'lg'; solid?: boolean; className?: string; style?: React.CSSProperties }
export declare function ItemIcon(props: ItemIconProps): React.ReactElement;

export interface NavItemProps { icon?: IconName; label: React.ReactNode; count?: React.ReactNode; badge?: { tone?: Tone; text: string } | null; /** A small status dot before the count or badge, for something to look at that isn't counted, e.g. unreviewed activity. */ dot?: boolean | Tone | { tone?: Tone; label?: string } | null; kbd?: string | string[]; active?: boolean; href?: string; onClick?: () => void; className?: string }
export declare function NavItem(props: NavItemProps): React.ReactElement;

export interface ItemRowProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'onClick'> { title: string; subtitle?: string; letter?: string; icon?: IconName; src?: string; time?: string; favorite?: boolean; alert?: 'warning' | 'danger'; mono?: boolean; active?: boolean; selected?: boolean; checked?: boolean; solid?: boolean; onClick?: (event: React.MouseEvent) => void; href?: string; className?: string }
export declare function ItemRow(props: ItemRowProps): React.ReactElement;

export interface FieldGroupProps { children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function FieldGroup(props: FieldGroupProps): React.ReactElement;

export interface SecretFieldProps { label: string; icon?: IconName; value?: React.ReactNode; totp?: string; copyValue?: string; secret?: boolean; mono?: boolean; multiline?: boolean; href?: string; reveal?: boolean; pinned?: boolean; copyable?: boolean; onCopy?: (label: string, value: string) => void; onReveal?: () => Promise<string | null> | string | null; copy?: () => Promise<boolean | void> | boolean | void; length?: number; children?: React.ReactNode; extra?: React.ReactNode; hint?: string }
export declare function SecretField(props: SecretFieldProps): React.ReactElement;

export interface TotpCodeServed { code: string; next: string; step: number; period?: number; now?: number }
export interface TotpCodeProps { secret?: string; code?: string; load?: () => Promise<TotpCodeServed | null> | TotpCodeServed | null; period?: number; digits?: number; size?: 'md' | 'lg'; onCode?: (code: string) => void; className?: string }
export declare function TotpCode(props: TotpCodeProps): React.ReactElement;

export interface ColorizedProps { value: string; className?: string }
export declare function Colorized(props: ColorizedProps): React.ReactElement;

export interface StrengthMeterProps { score: 0 | 1 | 2 | 3 | 4; bits?: number; label?: string; detail?: string; className?: string }
export declare function StrengthMeter(props: StrengthMeterProps): React.ReactElement;

export interface ToastProps { title: string; description?: string | null; tone?: 'success' | 'neutral' | 'warning' | 'danger'; icon?: IconName; action?: React.ReactNode; className?: string; style?: React.CSSProperties }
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

export interface SliderProps { value?: number; defaultValue?: number; min?: number; max?: number; step?: number; onChange?: (value: number) => void; label?: string; title?: React.ReactNode; description?: React.ReactNode; readout?: boolean | ((value: number) => React.ReactNode); id?: string; className?: string }
export declare function Slider(props: SliderProps): React.ReactElement;

export interface ProgressProps { value?: number; max?: number; tone?: 'success' | 'warning' | 'danger'; indeterminate?: boolean; label?: string; className?: string }
export declare function Progress(props: ProgressProps): React.ReactElement;

export interface CalloutProps { tone?: Tone; icon?: IconName; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }
export declare function Callout(props: CalloutProps): React.ReactElement;

export interface EmptyStateProps { icon?: IconName; /** Several tiles side by side, in place of icon. */ icons?: IconName[]; /** A dashed box, for a pane that takes dropped files. */ drop?: boolean; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }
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
export interface ChoiceTileProps { value?: string; icon?: IconName; tile?: ItemIconProps; leading?: React.ReactNode; media?: React.ReactNode; title: React.ReactNode; badge?: React.ReactNode; description?: React.ReactNode; meta?: React.ReactNode; trailing?: React.ReactNode; footer?: React.ReactNode; children?: React.ReactNode; selected?: boolean; disabled?: boolean; arrow?: boolean; variant?: 'tile' | 'list' | 'card' | 'media'; compact?: boolean; onSelect?: (value?: string) => void; onClick?: (value?: string) => void; className?: string }
export declare function ChoiceTile(props: ChoiceTileProps): React.ReactElement;

export interface ReviewRowProps { title: string; subtitle?: React.ReactNode; name?: string; letter?: string; icon?: IconName; src?: string; solid?: boolean; checked?: boolean; onCheck?: (checked: boolean) => void; disabled?: boolean; badges?: React.ReactNode; trailing?: React.ReactNode; tone?: 'warning' | 'danger'; expanded?: boolean; onToggle?: () => void; children?: React.ReactNode; className?: string }
export declare function ReviewRow(props: ReviewRowProps): React.ReactElement;

export interface HintProps { tone?: 'warning' | 'danger' | null; icon?: IconName | React.ReactElement; children?: React.ReactNode; className?: string }
export declare function Hint(props: HintProps): React.ReactElement;

export interface PageHeaderProps { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode; size?: 'md' | 'lg'; children?: React.ReactNode; className?: string }
export declare function PageHeader(props: PageHeaderProps): React.ReactElement;

export interface CardProps { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; footNote?: React.ReactNode; danger?: boolean; flush?: boolean; id?: string; children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function Card(props: CardProps): React.ReactElement;

export interface DisclosureProps { /** Default "Advanced". */ title?: React.ReactNode; /** What is inside, in a few words, at the right end of the line. */ summary?: React.ReactNode; defaultOpen?: boolean; children?: React.ReactNode; className?: string }
export declare function Disclosure(props: DisclosureProps): React.ReactElement;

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

export interface OverlineAction { label: React.ReactNode; icon?: IconName; onClick?: () => void; disabled?: boolean }
export interface OverlineProps { children?: React.ReactNode; count?: React.ReactNode; action?: React.ReactNode | OverlineAction; as?: 'div' | 'h2' | 'h3' | 'span'; id?: string; className?: string }
export declare function Overline(props: OverlineProps): React.ReactElement;
export interface ToastData { key: string | number; title: string; description?: string | null; tone?: 'success' | 'neutral' | 'warning' | 'danger'; icon?: IconName; duration?: number; action?: React.ReactNode }
export interface ToastHostProps { toast?: ToastData | null; onClear?: (key: string | number) => void; placement?: 'bottom' | 'bottom-end' | 'contained'; className?: string }
export declare function ToastHost(props: ToastHostProps): React.ReactElement;
export interface OtpInputProps { length?: number; value?: string; onChange?: (value: string) => void; invalid?: boolean; autoFocus?: boolean; disabled?: boolean; label?: string; className?: string }
export declare function OtpInput(props: OtpInputProps): React.ReactElement;

export interface AuthFrameProps { children?: React.ReactNode; footer?: React.ReactNode; wide?: boolean; grid?: boolean; bare?: boolean; className?: string }
export declare function AuthFrame(props: AuthFrameProps): React.ReactElement;
export interface AuthHeadProps { mark?: boolean; markSize?: number; halo?: boolean; open?: boolean; pulse?: boolean; icon?: IconName; title?: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function AuthHead(props: AuthHeadProps): React.ReactElement;
export interface AuthCardProps { children?: React.ReactNode; footer?: React.ReactNode; footerStart?: React.ReactNode; as?: 'div' | 'form' | 'section'; onSubmit?: (e: React.FormEvent) => void; className?: string }
export declare function AuthCard(props: AuthCardProps): React.ReactElement;
export interface AuthLinkProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { icon?: IconName; iconRight?: IconName; dot?: boolean; size?: 'sm' | 'md'; href?: string; children?: React.ReactNode; className?: string }
export declare const AuthLink: React.ForwardRefExoticComponent<AuthLinkProps & React.RefAttributes<HTMLButtonElement>>;
export interface DividerProps { children?: React.ReactNode; className?: string }
export declare function Divider(props: DividerProps): React.ReactElement;
export interface KeyDerivationProps { title: React.ReactNode; detail?: React.ReactNode; value?: number; duration?: number; framed?: boolean; className?: string }
export declare function KeyDerivation(props: KeyDerivationProps): React.ReactElement;
export interface TouchIdButtonProps extends Omit<ButtonProps, 'variant' | 'size' | 'block' | 'icon'> { scanning?: boolean; glyph?: boolean }
export declare const TouchIdButton: React.ForwardRefExoticComponent<TouchIdButtonProps & React.RefAttributes<HTMLButtonElement>>;

export interface WizardStep { value: string; label: React.ReactNode; optional?: boolean | string; disabled?: boolean }
export interface WizardProps { steps: Array<string | WizardStep>; value?: string; reached?: string; onStep?: (value: string) => void; complete?: boolean; brand?: React.ReactNode; note?: React.ReactNode; noteIcon?: IconName | null; title?: React.ReactNode; description?: React.ReactNode; count?: React.ReactNode | false; footer?: React.ReactNode; footerStart?: React.ReactNode; bodyKey?: string | number; label?: string; children?: React.ReactNode; className?: string }
export declare function Wizard(props: WizardProps): React.ReactElement;

export interface GeneratorOptions { mode: 'random' | 'passphrase' | 'pin'; length?: number; upper?: boolean; lower?: boolean; digits?: boolean; symbols?: boolean; avoidAmbiguous?: boolean; words?: number; separator?: string; capitalize?: boolean; number?: boolean; pinLength?: number }
export interface GeneratorProps { value: string; options: GeneratorOptions; onChange?: (patch: Partial<GeneratorOptions>) => void; onRegenerate?: () => void; onCopy?: (value: string) => void; strength?: { score: number; bits?: number; detail?: React.ReactNode }; onUse?: (value: string) => void; useLabel?: React.ReactNode; useIcon?: IconName; useDisabled?: boolean; regenerateKbd?: string | string[]; compact?: boolean; basic?: boolean; className?: string }
export declare function Generator(props: GeneratorProps): React.ReactElement;

export interface PaneBarProps { children?: React.ReactNode; className?: string }
export declare function PaneBar(props: PaneBarProps): React.ReactElement;
export interface BreadcrumbItem { label: React.ReactNode; icon?: IconName; onClick?: () => void; accent?: boolean }
export interface BreadcrumbsProps { items?: BreadcrumbItem[]; current: React.ReactNode; label?: string; className?: string }
export declare function Breadcrumbs(props: BreadcrumbsProps): React.ReactElement;
export interface ItemHeroProps { icon?: React.ReactNode; title: React.ReactNode; badges?: React.ReactNode; children?: React.ReactNode; stacked?: boolean; className?: string }
export declare function ItemHero(props: ItemHeroProps): React.ReactElement;
export interface IdentifierProps { space: React.ReactNode; type: React.ReactNode; name: React.ReactNode; onClick?: () => void; title?: string; className?: string }
export declare function Identifier(props: IdentifierProps): React.ReactElement;
export interface MetaLineProps { children?: React.ReactNode; className?: string }
export declare function MetaLine(props: MetaLineProps): React.ReactElement;
export interface SectionHeadingProps { title: React.ReactNode; aside?: React.ReactNode; as?: 'div' | 'h2' | 'h3'; className?: string }
export declare function SectionHeading(props: SectionHeadingProps): React.ReactElement;

export interface ListHeaderProps { title: React.ReactNode; count?: React.ReactNode; leading?: React.ReactNode; actions?: React.ReactNode; search?: React.ReactNode; className?: string }
export declare function ListHeader(props: ListHeaderProps): React.ReactElement;
export interface ListGroupProps { label: React.ReactNode; count?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function ListGroup(props: ListGroupProps): React.ReactElement;
export interface SelectionBarProps { count: number; detail?: React.ReactNode; /** bar takes the place of a page's toolbar. */ variant?: 'strip' | 'bar'; onClear?: () => void; onSelectAll?: () => void; actions?: React.ReactNode; className?: string }
export declare function SelectionBar(props: SelectionBarProps): React.ReactElement;

export interface SideNavProps { title?: React.ReactNode; search?: React.ReactNode; children?: React.ReactNode; empty?: React.ReactNode; label?: string; className?: string }
export declare function SideNav(props: SideNavProps): React.ReactElement;
export interface SideNavGroupProps { label?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function SideNavGroup(props: SideNavGroupProps): React.ReactElement;

export interface QuickLookProps { icon?: IconName; title: React.ReactNode; subtitle?: React.ReactNode; footer?: React.ReactNode; onClose?: () => void; closing?: boolean; label?: string; scrimRef?: React.Ref<HTMLDivElement>; children?: React.ReactNode; className?: string }
export declare const QuickLook: React.ForwardRefExoticComponent<QuickLookProps & React.RefAttributes<HTMLDivElement>>;

export interface TableProps { head?: React.ReactNode[]; children?: React.ReactNode; variant?: 'card' | 'inset'; hover?: boolean; columns?: string; label?: string; className?: string; style?: React.CSSProperties }
export declare function Table(props: TableProps): React.ReactElement;
export interface TableRowProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onClick'> { head?: boolean; tone?: 'danger'; onClick?: (event: React.MouseEvent) => void; children?: React.ReactNode; className?: string }
export declare function TableRow(props: TableRowProps): React.ReactElement;

export interface TimelineProps { children?: React.ReactNode; className?: string }
export declare function Timeline(props: TimelineProps): React.ReactElement;
export interface TimelineItemProps { current?: boolean; title?: React.ReactNode; meta?: React.ReactNode; aside?: React.ReactNode; summary?: React.ReactNode; open?: boolean; onToggle?: () => void; actions?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function TimelineItem(props: TimelineItemProps): React.ReactElement;
export interface DiffRowProps { label: React.ReactNode; from: React.ReactNode; to: React.ReactNode; className?: string }
export declare function DiffRow(props: DiffRowProps): React.ReactElement;

export interface CodeProps { children?: React.ReactNode; className?: string }
export declare function Code(props: CodeProps): React.ReactElement;
export interface TagProps { children?: React.ReactNode; icon?: IconName; onRemove?: () => void; removeLabel?: string; onAdd?: () => void; fixed?: boolean; className?: string }
export declare function Tag(props: TagProps): React.ReactElement;
export interface ColorPickerProps { colors: string[]; value?: number; onChange?: (index: number) => void; label?: string; popover?: boolean; disabled?: boolean; className?: string }
export declare function ColorPicker(props: ColorPickerProps): React.ReactElement;

export interface ShortcutRowProps {
  label: React.ReactNode;
  /** A second line, cut to one line with an ellipsis, e.g. what a range covers. */
  detail?: React.ReactNode;
  /** Keycaps, e.g. ['⇧', '⌘', 'C']. Empty or missing shows `emptyLabel`. */
  keys?: string[] | null;
  /** The last keycaps of a range: keys ['⌘', '1'] with to ['9'] reads "⌘ 1 to 9". */
  to?: string[];
  /** A word after the keys, e.g. 'click' for ⌘ click. */
  after?: string;
  /** The keys become a button that calls onRecord. */
  editable?: boolean;
  recording?: boolean;
  /** Keycaps held so far while recording, e.g. the modifiers. */
  preview?: string[];
  /** Marks the row as changed from its default and shows a reset button when onReset is set. */
  changed?: boolean;
  onRecord?: () => void;
  onReset?: () => void;
  /** A line under the row, e.g. why a combo cannot be used or which action has it. */
  message?: React.ReactNode;
  tone?: 'neutral' | 'warning' | 'danger';
  /** Buttons at the end of the message, e.g. Cancel and Replace. */
  actions?: React.ReactNode;
  emptyLabel?: string;
  recordingLabel?: string;
  className?: string;
}
export declare function ShortcutRow(props: ShortcutRowProps): React.ReactElement;

export interface DatePickerProps { /** "YYYY-MM-DD", or "" for no date. */ value?: string; defaultValue?: string; /** Called with "YYYY-MM-DD", or "" when cleared. */ onChange?: (value: string) => void; /** Earliest and latest allowed dates, "YYYY-MM-DD". */ min?: string; max?: string; /** The view the calendar opens on; "year" suits birth dates. */ startView?: 'day' | 'month' | 'year'; placeholder?: string; label?: React.ReactNode; hint?: React.ReactNode; id?: string; size?: 'sm' | 'md'; disabled?: boolean; className?: string }
export declare const DatePicker: React.ForwardRefExoticComponent<DatePickerProps & React.RefAttributes<HTMLInputElement>>;

export type MediaType = 'photo' | 'video' | 'audio' | 'file';
export interface MediaTileProps { view?: 'grid' | 'list'; type?: MediaType; name: string; /** A data: or object URL. For audio, its waveform in white on black. Ignored while locked. */ thumb?: string | null; /** Width over height. Measured from the thumbnail when missing. */ ratio?: number; /** A file with its own password: no thumbnail and a lock. */ locked?: boolean; /** Seconds. */ duration?: number; /** Bytes. */ size?: number; /** "JPG", "MP4". */ kind?: string; /** The Added column of a list. */ added?: React.ReactNode; /** Replaces the kind and size. */ detail?: React.ReactNode; selected?: boolean; /** Something is selected: every check shows and a click toggles. */ selecting?: boolean; /** Shows the check circle; called with the next state and the click. */ onSelect?: (selected: boolean, event: React.MouseEvent) => void; onOpen?: (event: React.MouseEvent) => void; /** Right-click: open the same actions as `menu` at the pointer. */ onContextMenu?: (e: React.MouseEvent) => void; /** Usually a Menu with an ellipsis IconButton, shown on hover. */ menu?: React.ReactNode; className?: string; style?: React.CSSProperties }
export declare function MediaTile(props: MediaTileProps): React.ReactElement;
export interface MediaGridProps { view?: 'grid' | 'list'; children?: React.ReactNode; /** Where a row's height starts, in px. */ rowHeight?: number; /** A stand-in while the files load. */ loading?: boolean; label?: string; className?: string; style?: React.CSSProperties }
export declare function MediaGrid(props: MediaGridProps): React.ReactElement;
export interface MediaGroupsProps { children?: React.ReactNode; className?: string }
export declare function MediaGroups(props: MediaGroupsProps): React.ReactElement;
export interface MediaGroupProps { label: React.ReactNode; count?: number; selected?: boolean; selecting?: boolean; onSelect?: (selected: boolean) => void; children?: React.ReactNode; className?: string }
export declare function MediaGroup(props: MediaGroupProps): React.ReactElement;
export interface MediaMeta { width: number; height: number; duration: number }
export interface MediaStripItem { id: string | number; name: string; type?: MediaType; thumb?: string | null; ratio?: number; locked?: boolean }
export interface MediaViewerProps { src?: string; kind?: 'image' | 'video' | 'audio'; name?: React.ReactNode; /** "JPG · 2.4 MB", after the position. */ meta?: React.ReactNode; /** "3 of 12". */ position?: React.ReactNode; /** The thumbnail, shown blurred until src has loaded. */ placeholder?: string; /** The waveform of a recording, 0 to 1 per bar. */ peaks?: number[] | null; /** The filmstrip: every file of the current list. */ strip?: MediaStripItem[]; /** The open file's id in strip. */ current?: string | number; onGo?: (id: string | number) => void; /** IconButtons at the end of the top bar. */ actions?: React.ReactNode; /** The Info panel, toggled with I. Usually a FactList. */ info?: React.ReactNode; onClose?: () => void; onPrev?: () => void; onNext?: () => void; /** The file's own size and length, once it has loaded. */ onMeta?: (meta: MediaMeta) => void; /** The image, video or audio failed to load. */ onError?: () => void; /** Replaces the built-in media, e.g. a password prompt for a locked file. */ children?: React.ReactNode; /** portal (default) renders into document.body; contained stays in its parent. */ layer?: 'portal' | 'contained'; label?: string; className?: string }
export declare function MediaViewer(props: MediaViewerProps): React.ReactElement;
export interface MediaPlayerProps { kind?: 'video' | 'audio'; src?: string; poster?: string; name?: React.ReactNode; peaks?: number[] | null; autoPlay?: boolean; onMeta?: (meta: MediaMeta) => void; onError?: () => void; className?: string }
export declare function MediaPlayer(props: MediaPlayerProps): React.ReactElement;
export interface WaveformProps { /** 0 to 1 per bar. */ peaks: number[]; /** 0 to 1 played. */ progress?: number; className?: string }
export declare function Waveform(props: WaveformProps): React.ReactElement;
export interface FactListProps { children?: React.ReactNode; className?: string }
export declare function FactList(props: FactListProps): React.ReactElement;
export interface FactProps { icon: IconName; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }
export declare function Fact(props: FactProps): React.ReactElement;
export interface UsageMeterProps { /** Bytes. */ used: number; quota: number; label?: string; /** inline is one line, for under a page title. */ layout?: 'block' | 'inline'; className?: string }
export declare function UsageMeter(props: UsageMeterProps): React.ReactElement;
export interface TransferItem { id: string | number; name: string; type?: MediaType; thumb?: string | null; state?: 'waiting' | 'active' | 'done' | 'failed'; detail?: React.ReactNode; /** 0 to 1 while active; a spinner without it. */ progress?: number | null; action?: React.ReactNode }
export interface TransferTrayProps { title: React.ReactNode; detail?: React.ReactNode; /** 0 to 1 for the whole batch. */ progress?: number | null; items?: TransferItem[]; actions?: React.ReactNode; open?: boolean; onToggle?: () => void; onClose?: () => void; layer?: 'fixed' | 'contained'; className?: string }
export declare function TransferTray(props: TransferTrayProps): React.ReactElement;
export interface DropOverlayProps { icon?: IconName; title?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function DropOverlay(props: DropOverlayProps): React.ReactElement;
export interface LockGateProps { title?: React.ReactNode; description?: React.ReactNode; /** master: Touch ID or the master password. password: the Vault's own password. */ mode?: 'master' | 'password'; touchId?: boolean; scanning?: boolean; touchLabel?: React.ReactNode; scanLabel?: React.ReactNode; onTouchId?: () => void; onSubmit?: (password: string) => void; busy?: boolean; error?: React.ReactNode; shakeKey?: number | string; placeholder?: string; footnote?: React.ReactNode; className?: string }
export declare function LockGate(props: LockGateProps): React.ReactElement;

declare global {
  interface Window {
    APM: { DatePicker: typeof DatePicker; Icon: typeof Icon; Mark: typeof Mark; Spinner: typeof Spinner; Kbd: typeof Kbd; Command: typeof Command; Button: typeof Button; IconButton: typeof IconButton; Tooltip: typeof Tooltip; Input: typeof Input; PasswordInput: typeof PasswordInput; SearchField: typeof SearchField; Select: typeof Select; Textarea: typeof Textarea; Checkbox: typeof Checkbox; Switch: typeof Switch; SegmentedControl: typeof SegmentedControl; setNativeSegments: typeof setNativeSegments; Tabs: typeof Tabs; Slider: typeof Slider; Badge: typeof Badge; ItemIcon: typeof ItemIcon; Avatar: typeof Avatar; NavItem: typeof NavItem; ItemRow: typeof ItemRow; FieldGroup: typeof FieldGroup; SecretField: typeof SecretField; SettingRow: typeof SettingRow; TotpCode: typeof TotpCode; Colorized: typeof Colorized; StrengthMeter: typeof StrengthMeter; Progress: typeof Progress; Callout: typeof Callout; EmptyState: typeof EmptyState; Toast: typeof Toast; Dialog: typeof Dialog; Menu: typeof Menu; MenuList: typeof MenuList; CommandMenu: typeof CommandMenu; FileDrop: typeof FileDrop; Stepper: typeof Stepper; StatGroup: typeof StatGroup; CompareTable: typeof CompareTable; ChoiceGroup: typeof ChoiceGroup; ChoiceTile: typeof ChoiceTile; ReviewRow: typeof ReviewRow; Hint: typeof Hint; PageHeader: typeof PageHeader; Card: typeof Card; Disclosure: typeof Disclosure; KeyValueList: typeof KeyValueList; KeyValue: typeof KeyValue; Status: typeof Status; Chip: typeof Chip; CodeBlock: typeof CodeBlock; StepList: typeof StepList; Meter: typeof Meter; TouchIdGlyph: typeof TouchIdGlyph; ApprovalSheet: typeof ApprovalSheet; Drawer: typeof Drawer; Severity: typeof Severity; FindingRow: typeof FindingRow; FixStep: typeof FixStep; ProblemList: typeof ProblemList; ProblemRow: typeof ProblemRow; EventRow: typeof EventRow; Sparkline: typeof Sparkline; QRCode: typeof QRCode; ApprovalWords: typeof ApprovalWords; DeviceRow: typeof DeviceRow; SyncStatus: typeof SyncStatus; SyncProgress: typeof SyncProgress; syncProgressText: typeof syncProgressText; initials: typeof initials; Overline: typeof Overline; ToastHost: typeof ToastHost; OtpInput: typeof OtpInput; AuthFrame: typeof AuthFrame; AuthHead: typeof AuthHead; AuthCard: typeof AuthCard; AuthLink: typeof AuthLink; Divider: typeof Divider; KeyDerivation: typeof KeyDerivation; TouchIdButton: typeof TouchIdButton; Wizard: typeof Wizard; Generator: typeof Generator; PaneBar: typeof PaneBar; Breadcrumbs: typeof Breadcrumbs; ItemHero: typeof ItemHero; Identifier: typeof Identifier; MetaLine: typeof MetaLine; SectionHeading: typeof SectionHeading; ListHeader: typeof ListHeader; ListGroup: typeof ListGroup; SelectionBar: typeof SelectionBar; SideNav: typeof SideNav; SideNavGroup: typeof SideNavGroup; QuickLook: typeof QuickLook; MediaTile: typeof MediaTile; MediaGrid: typeof MediaGrid; MediaGroups: typeof MediaGroups; MediaGroup: typeof MediaGroup; MediaViewer: typeof MediaViewer; MediaPlayer: typeof MediaPlayer; Waveform: typeof Waveform; FactList: typeof FactList; Fact: typeof Fact; UsageMeter: typeof UsageMeter; TransferTray: typeof TransferTray; DropOverlay: typeof DropOverlay; LockGate: typeof LockGate; Table: typeof Table; TableRow: typeof TableRow; Timeline: typeof Timeline; TimelineItem: typeof TimelineItem; DiffRow: typeof DiffRow; Code: typeof Code; Tag: typeof Tag; ColorPicker: typeof ColorPicker; ShortcutRow: typeof ShortcutRow; icons: IconName[]; totp: typeof totp; copyText: typeof copyText; qr: typeof qr; platformInfo: typeof platformInfo };
  }
}
