import RelationshipElement from '@arcgis/core/form/elements/RelationshipElement'
import type FeatureLayer from '@arcgis/core/layers/FeatureLayer'
import type SubtypeSublayer from '@arcgis/core/layers/support/SubtypeSublayer'
import type RelationshipContent from '@arcgis/core/popup/content/RelationshipContent'

const hasSubstitutionTag = (value?: string | null): boolean => !!value?.match(/{.*?}/g)

const cleanSubstitutionText = (value?: string | null): string => {
  return (value ? value.replace(/{.*?}/g, '') : '').trim().replace(/:+$/, '')
}

export const convertRelationships = (
  layer: FeatureLayer | SubtypeSublayer,
  contentElement?: RelationshipContent | null,
): RelationshipElement | null => {
  const relationships = layer.relationships ?? []
  if (!contentElement) return null

  const relationshipId = contentElement.relationshipId
  if (relationshipId == null) return null

  const relationship = relationships.find((item) => item.id === relationshipId)
  const isSupported = !!relationship
    && relationship.role !== 'destination'
    && relationship.cardinality !== 'many-to-many'
    && relationship.relationshipTableId == null
  if (!isSupported) return null

  const title = hasSubstitutionTag(contentElement.title) ? '' : contentElement.title
  const description = hasSubstitutionTag(contentElement.description) ? '' : contentElement.description

  return new RelationshipElement({
    relationshipId: relationship.id,
    label: cleanSubstitutionText(title) || relationship.name,
    description: cleanSubstitutionText(description) || null,
    displayCount: contentElement.displayCount ?? (relationship.cardinality === 'one-to-one' ? 1 : 3),
    orderByFields: contentElement.orderByFields ?? [],
    editableExpression: 'booleanTrue',
  })
}
