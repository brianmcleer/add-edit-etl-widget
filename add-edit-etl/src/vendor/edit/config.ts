import type {
  ImmutableObject,
  UseDataSource,
  FieldSchema
} from 'jimu-core'

export enum EditModeType {
  Attribute = 'ATTRIBUTE',
  Geometry = 'GEOMETRY'
}

export enum LayerHonorModeType {
  // Webmap is used for both "Atrribute only" and "Interact with a Map widget" modes.
  // In "Attribute only" mode, it means honoring the layer's settings. For backward compatibility, we won't change this naming.
  // In "Interact with a Map widget" mode, it means honoring the web map's settings.
  Webmap = 'WEBMAP',
  Custom = 'CUSTOM'
}

export enum ImportHintType {
  NoMap = 'NOMAP',
  NoLayer = 'NOEDITABLE'
}

export enum SnapSettingMode {
  Prescriptive = 'PRESCRIPTIVE',
  Flexible = 'FLEXIBLE'
}

export interface TreeFields extends FieldSchema {
  children?: TreeFields[]
  groupKey?: number
  editAuthority?: boolean
  subDescription?: string
  editable?: boolean
}

export interface LayersConfig {
  id: string
  name: string
  useDataSource: UseDataSource
  addRecords?: boolean
  deleteRecords?: boolean
  updateRecords?: boolean
  updateAttributes?: boolean
  updateGeometries?: boolean
  showFields: FieldSchema[]
  groupedFields: TreeFields[]
  layerHonorMode: LayerHonorModeType
  // If true, use popup settings in webmap, otherwise use form settings in webmap.
  // This property only takes effect when layerHonorMode is Webmap.
  usePopupSettings?: boolean
}

export interface MapViewConfig {
  customizeLayers: boolean
  customJimuLayerViewIds?: string[]
  layersConfig?: LayersConfig[]
}

export interface MapViewsConfig {
  [jimuMapViewId: string]: MapViewConfig
}

export interface Config {
  layersConfig?: LayersConfig[] // feature form
  mapViewsConfig?: MapViewsConfig
  editMode: EditModeType // common
  gridSnapping?: boolean
  selfSnapping?: boolean
  featureSnapping?: boolean
  defaultGridEnabled?: boolean
  defaultSelfEnabled?: boolean
  defaultFeatureEnabled?: boolean
  defaultSnapLayers?: string[]
  snappingTolerance?: number
  description: string // feature form
  noDataMessage: string // feature form
  snapSettingMode: SnapSettingMode
  tooltip?: boolean
  defaultTooltipEnabled?: boolean
  segmentLabel?: boolean
  defaultSegmentLabelEnabled?: boolean
  templateFilter?: boolean
  relatedRecords?: boolean
  liveDataEditing?: boolean
  initialReshapeMode?: boolean
  batchEditing?: boolean
  /**
   * Enables advanced editing tools in the widget interface.
   * When set to true, additional editing functionalities such as split, merge and copy&paste operations become available.
   * This property is related to `splitButton`, `mergeButton` and `copyPaste`, which control the visibility of the respective buttons.
   */
  advancedEditingTools?: boolean
  splitButton?: boolean
  mergeButton?: boolean
  copyPaste?: boolean
}

export type IMConfig = ImmutableObject<Config>
