import FieldElement from '@arcgis/core/form/elements/FieldElement'
import GroupElement from '@arcgis/core/form/elements/GroupElement'
import ComboBoxInput from '@arcgis/core/form/elements/inputs/ComboBoxInput'
import DatePickerInput from '@arcgis/core/form/elements/inputs/DatePickerInput'
import DateTimeOffsetPickerInput from '@arcgis/core/form/elements/inputs/DateTimeOffsetPickerInput'
import DateTimePickerInput from '@arcgis/core/form/elements/inputs/DateTimePickerInput'
import TextAreaInput from '@arcgis/core/form/elements/inputs/TextAreaInput'
import TextBoxInput from '@arcgis/core/form/elements/inputs/TextBoxInput'
import TimePickerInput from '@arcgis/core/form/elements/inputs/TimePickerInput'
import type { Input } from '@arcgis/core/form/elements/inputs'
import type FeatureLayer from '@arcgis/core/layers/FeatureLayer'
import type Field from '@arcgis/core/layers/support/Field'
import type SubtypeSublayer from '@arcgis/core/layers/support/SubtypeSublayer'
import type { FieldInfoProperties } from '@arcgis/core/popup/FieldInfo'
import type FieldsContent from '@arcgis/core/popup/content/FieldsContent'

const RESERVED_FIELD_NAMES = new Set([
  'OBJECTID',
  'FID',
  'SHAPE',
  'Shape',
  'Shape_Length',
  'Shape_Area',
  'GlobalID',
])

const getInvalidFields = (layer: FeatureLayer | SubtypeSublayer): Set<string> => {
  const invalid = new Set<string>(RESERVED_FIELD_NAMES)
  const floorField = (layer as FeatureLayer).floorInfo?.floorField
  if (floorField) invalid.add(floorField)

  const unsupportedFieldTypes = new Set(['geometry', 'raster', 'blob', 'xml'])
  const fields = layer.fields ?? []
  fields.forEach((field) => {
    if (unsupportedFieldTypes.has(field.type)) {
      invalid.add(field.name)
    }
  })

  const subtypeField = layer.subtypeField
  if (layer.type === 'subtype-sublayer' && subtypeField) {
    invalid.add(subtypeField)
  }

  return invalid
}


export const convertFieldInfosToFieldElements = (
  layer: FeatureLayer | SubtypeSublayer,
  fieldInfos: FieldInfoProperties[],
): FieldElement[] => {
  const fields = layer.fields ?? []
  const fieldMap = new Map(fields.map((field) => [field.name, field] as const))
  const invalidFields = getInvalidFields(layer)

  return fieldInfos
    .filter((fieldInfo) => {
      const fieldName = fieldInfo.fieldName
      const field = fieldName ? fieldMap.get(fieldName) : undefined
      return !!fieldName && !invalidFields.has(fieldName) && !!field?.editable
    })
    .map((fieldInfo) => {
      const fieldName = fieldInfo.fieldName
      const field = fieldName ? fieldMap.get(fieldName) : undefined
      if (!field) return null

      const editableExpression =(layer.relationships ?? []).some((relationship) => relationship.role === 'destination' && relationship.keyField === fieldName)
        ? 'booleanFalse'
        : 'booleanTrue'
      return toFieldElement(fieldInfo, field, editableExpression)
    })
    .filter((element): element is FieldElement => !!element)
}

const getInputForFieldCore = (field: Field): Input => {
  const { domain, type, nullable } = field
  const maxLength = typeof field.length === 'number' && field.length > 0 ? field.length : undefined

  if (domain?.type === 'coded-value') {
    return new ComboBoxInput({
      showNoValueOption: nullable,
    })
  }

  switch (type) {
    case 'string':
    case 'big-integer':
    case 'small-integer':
    case 'integer':
    case 'long':
    case 'single':
    case 'double':
    case 'guid':
      return new TextBoxInput({ maxLength })
    case 'date':
      return new DateTimePickerInput({ includeTime: true })
    case 'date-only':
      return new DatePickerInput()
    case 'time-only':
      return new TimePickerInput({ timeResolution: 'minutes' })
    case 'timestamp-offset':
      return new DateTimeOffsetPickerInput({
        timeResolution: 'minutes',
        includeTimeOffset: true,
      })
    default:
      return new TextBoxInput({ maxLength })
  }
}

const toFieldElement = (
  fieldInfo: FieldInfoProperties,
  field: Field,
  editableExpressionName: string,
): FieldElement | null => {
  const fieldName = fieldInfo.fieldName
  if (!fieldName) return null

  const stringFieldOption = fieldInfo.stringFieldOption
  if (!stringFieldOption || !['text-box', 'text-area'].includes(stringFieldOption)) {
    return null
  }

  let input: Input = getInputForFieldCore(field)
  if (stringFieldOption === 'text-area') {
    const baseInputJson = input.toJSON?.() ?? {}
    input = new TextAreaInput(baseInputJson)
  }

  const element = new FieldElement({
    fieldName,
    label: fieldInfo.label || fieldName,
    hint: fieldInfo.tooltip || undefined,
    editableExpression: editableExpressionName,
    input,
  })

  const dateFormat = fieldInfo.format?.dateFormat
  if (
    element.input?.type === 'datetime-picker'
    && dateFormat
    && !dateFormat.includes('time')
  ) {
    element.input.includeTime = false
  }

  return element
}

export const convertContentFieldsToGroupElements = (
  layer: FeatureLayer | SubtypeSublayer,
  contentElement: FieldsContent,
): GroupElement | null => {
  const elements: FieldElement[] = convertFieldInfosToFieldElements(
    layer,
    contentElement.fieldInfos ?? [],
  )
  if (!elements.length) return null

  const cleanSubstitutionText = (value?: string | null): string => {
    return (value ? value.replace(/{.*?}/g, '') : '').trim().replace(/:+$/, '')
  }

  return new GroupElement({
    elements,
    label: cleanSubstitutionText(contentElement.title) || 'Group',
    description: contentElement.description
      ? cleanSubstitutionText(contentElement.description)
      : null,
  })
}
