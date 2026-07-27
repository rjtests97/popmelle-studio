// ---------------------------------------------------------------------------
// Popmelle Jacket Preview Studio — core types
//
// COORDINATE SYSTEM
// All geometry is stored in INCHES, never pixels. Origin (0,0) is the
// top-left of the jacket's back panel bounding box; x grows right, y grows
// down. Pixels only exist at render time (inches * pixelsPerInch).
//
// Storing inches is what makes the preview truthful: the patches are real
// physical objects at fixed sizes, so the only thing that changes between a
// size 1 and a size 14 is the jacket around them.
// ---------------------------------------------------------------------------

export interface JacketSize {
  size: number;
  years: string;
  garment: {
    chestCircumferenceIn: number;
    shoulderIn: number;
    sleeveIn: number;
    lengthIn: number;
  };
  backPanel: { widthIn: number; heightIn: number; centerXIn: number };
  printArea: { xIn: number; yIn: number; widthIn: number; heightIn: number };
  yokeDepthIn: number;
  hemDepthIn: number;
  crownZone: {
    centerXIn: number;
    centerYIn: number;
    maxWidthIn: number;
    maxHeightIn: number;
  };
  typicalMaxLetters: number;
  canvas: { widthIn: number; heightIn: number };
}

export interface SizeBook {
  units: string;
  notes: string[];
  render: { screenPPI: number; exportPPI: number };
  sizes: JacketSize[];
}

export interface LetterColor {
  id: string;
  label: string;
  inStock: boolean;
}

export interface LetterBook {
  heightIn: number;
  letterGapIn: number;
  wordGapIn: number;
  colors: LetterColor[];
  assetPattern: string;
  metrics: Record<string, { widthIn: number }>;
  notes: string[];
}

export interface Patch {
  id: string;
  name: string;
  category: string;
  colors: string[];
  widthIn: number;
  heightIn: number;
  licensed: boolean;
  placeholderGlyph: string;
  image: string;
  inStock: boolean;
}

export interface PatchBook {
  categories: string[];
  colorFilters: string[];
  patches: Patch[];
  notes: string[];
}

// --- Design elements -------------------------------------------------------

export type ElementKind = "letter" | "patch";

export interface DesignElement {
  id: string;
  kind: ElementKind;
  /** Letter character (A-Z) or patch id. */
  refId: string;
  /** Letter colour id. Unused for patches. */
  colorId?: string;
  label: string;
  /** Centre point, inches, back-panel space. */
  xIn: number;
  yIn: number;
  /** Physical size, inches. Not user-editable — patches cannot be resized. */
  widthIn: number;
  heightIn: number;
  rotation: number;
  opacity: number;
  flipX: boolean;
  locked: boolean;
  hidden: boolean;
  /** Elements sharing a group are re-laid-out together (e.g. the name). */
  groupId?: string;
}

export type ApprovalStatus =
  | "Draft"
  | "Sent"
  | "Approved"
  | "Changes Requested"
  | "Production";

export interface Design {
  id: string;
  orderId: string;
  customerName: string;
  childName: string;
  age: string;
  jacketSize: number;
  jacketColor: string;
  notes: string;
  status: ApprovalStatus;
  /** The name rendered on the jacket — often differs from childName. */
  displayName: string;
  nameColors: Record<number, string>;
  defaultLetterColor: string;
  showCrown: boolean;
  crownPatchId: string;
  elements: DesignElement[];
  createdAt: string;
  updatedAt: string;
}

export interface FitReport {
  fits: boolean;
  lines: string[];
  naturalWidthIn: number;
  availableWidthIn: number;
  warnings: string[];
}
