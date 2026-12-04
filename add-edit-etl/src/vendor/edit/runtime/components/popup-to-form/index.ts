import FormTemplate from '@arcgis/core/form/FormTemplate'
import type AttachmentElement from '@arcgis/core/form/elements/AttachmentElement'
import type FieldElement from '@arcgis/core/form/elements/FieldElement'
import type GroupElement from '@arcgis/core/form/elements/GroupElement'
import type RelationshipElement from '@arcgis/core/form/elements/RelationshipElement'
import type FeatureLayer from '@arcgis/core/layers/FeatureLayer'
import type SubtypeSublayer from '@arcgis/core/layers/support/SubtypeSublayer'
import type AttachmentsContent from '@arcgis/core/popup/content/AttachmentsContent'
import type FieldsContent from '@arcgis/core/popup/content/FieldsContent'
import type RelationshipContent from '@arcgis/core/popup/content/RelationshipContent'

import { convertAttachments } from './attachment'
import { convertFieldInfosToFieldElements, convertContentFieldsToGroupElements } from './field'
import { convertRelationships } from './relationship'
import { constructExpressionInfos } from '../utils'

const stripExpressionSubstitutionTags = (value?: string | null): string => value ? value.replace(/(\{expression\/).*?(\})/g, '') : ''

const resolvePopupTitle = async (layer: FeatureLayer | SubtypeSublayer): Promise<string> => {
  const popupTemplate = layer.popupTemplate
  const originalTitle = popupTemplate?.title

  let title = ''
  if (typeof originalTitle === 'string') {
    title = originalTitle
  } else if (originalTitle && typeof originalTitle === 'object') {
    try {
      const resolvedTitle = await originalTitle
      title = typeof resolvedTitle === 'string' ? resolvedTitle : ''
    } catch {
      title = ''
    }
  }

  const fallback = layer.title ?? ''
  return stripExpressionSubstitutionTags(title) || stripExpressionSubstitutionTags(fallback)
}

/**
 * Convert a layer PopupTemplate into a FormTemplate.
 */
export async function convertPopupTemplateToFormTemplate (
  layer: FeatureLayer | SubtypeSublayer,
): Promise<FormTemplate | undefined> {
  if (!layer) return undefined

  const popupTemplate = layer.popupTemplate
  const content = popupTemplate?.content
  const fieldInfos = popupTemplate?.fieldInfos ?? []
  const elements: Array<FieldElement | GroupElement | RelationshipElement | AttachmentElement> = []
  if (Array.isArray(content)) {
    content.forEach((contentElement) => {
      switch (contentElement.type) {
        case 'fields':
          {
            const fieldsContent = contentElement as FieldsContent
            const groupElement = convertContentFieldsToGroupElements(layer, fieldsContent)
            if (groupElement) {
              elements.push(groupElement)
            } else {
              elements.push(...convertFieldInfosToFieldElements(layer, fieldInfos))
            }
          }
          break
        case 'relationship':
          {
            const relationshipElement = convertRelationships(layer, contentElement as RelationshipContent)
            if (relationshipElement) elements.push(relationshipElement)
          }
          break
        case 'attachments':
          {
            const attachmentElement = convertAttachments(contentElement as AttachmentsContent)
            if (attachmentElement) elements.push(attachmentElement)
          }
          break
        default:
          break
      }
    })
  }

  if (!elements.length && fieldInfos.length) {
    elements.push(...convertFieldInfosToFieldElements(layer, fieldInfos))
  }

  if (!elements.length) return undefined

  const title = await resolvePopupTitle(layer)
  return new FormTemplate({
    title,
    elements,
    expressionInfos: constructExpressionInfos([])
  })
}
