import AttachmentElement from '@arcgis/core/form/elements/AttachmentElement'
import type { AttachmentElementProperties } from '@arcgis/core/form/elements/AttachmentElement'
import type AttachmentsContent from '@arcgis/core/popup/content/AttachmentsContent'

const getAttachmentInputFromAttachmentTypes = (
  attachmentTypes?: AttachmentsContent['attachmentTypes'],
): AttachmentElementProperties['input'] | undefined => {
  const filteredTypes = new Set(['application'])
  if (attachmentTypes?.includes('model') && attachmentTypes.includes('text')) filteredTypes.add('model')

  const supportedTypes = attachmentTypes?.filter((type) => !filteredTypes.has(type))
  if (!supportedTypes || supportedTypes.length === 0) {
    return { type: 'attachment' }
  }

  const isDocInput = supportedTypes.every((type) => type === 'model' || type === 'text')
  if (supportedTypes.length === 1 || isDocInput) {
    switch (supportedTypes[0]) {
      case 'image':
        return { type: 'image' }
      case 'video':
        return { type: 'video' }
      case 'audio':
        return { type: 'audio' }
      default:
        return { type: 'document' }
    }
  }

  const inputTypes = supportedTypes.map((type): { type: 'audio' | 'document' | 'image' | 'video' } =>
    (type === 'image' || type === 'video' || type === 'audio') ? { type } : { type: 'document' })
  return {
    type: 'attachment',
    inputTypes,
  }
}

export const convertAttachments = (contentElement?: AttachmentsContent | null): AttachmentElement | null => {
  if (!contentElement) return null

  const attachmentKeywords = contentElement.attachmentKeywords ?? []
  if (attachmentKeywords.length !== 1) return null

  return new AttachmentElement({
    label: contentElement.title,
    description: contentElement.description,
    attachmentKeyword: attachmentKeywords[0],
    allowUserRename: true,
    displayFilename: false,
    useOriginalFilename: true,
    editableExpression: 'booleanTrue',
    input: getAttachmentInputFromAttachmentTypes(contentElement.attachmentTypes),
  })
}
