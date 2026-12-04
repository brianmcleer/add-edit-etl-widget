import { DataSourceTypes, React, type SubtypeSublayerDataSource, dataSourceUtils, type FeatureDataRecord } from 'jimu-core'
import FeatureForm from '@arcgis/core/widgets/FeatureForm'
import BatchAttributeForm from '@arcgis/core/widgets/BatchAttributeForm'
import Graphic from '@arcgis/core/Graphic'
import Collection from '@arcgis/core/core/Collection'
import type { Edits } from '@arcgis/core/editing/types'
import { applyAttributeUpdates, getCreationAttributes, getLayerDefaultAttributes, getTimezone, updateDataSourceAfterEdit } from './utils'
import { getDataSourceById, getEditDataSource, getFlatFormElements } from '../../utils'
import { FormChangeType, type LayerInfo } from './feature-form-component'

interface UseFeatureFormOptions {
  activeLayerInfo: LayerInfo
  activeRecords: FeatureDataRecord[]
  sourceVersion: number
  editContainer: React.RefObject<HTMLDivElement>
}

export const getBatchUpdatedFeatures = (form: BatchAttributeForm): Collection<Graphic> => {
  const updateFeatures = form.features
  updateFeatures.forEach((feature) => {
    if (feature?.geometry) {
      feature.geometry = null
    }
    const updated = form.viewModel.getValues(feature)
    Object.keys(updated).forEach((fieldName) => {
      feature.attributes[fieldName] = updated[fieldName]
    })
  })
  return updateFeatures
}

const useFeatureForm = (options: UseFeatureFormOptions) => {
  const { activeLayerInfo, activeRecords, sourceVersion, editContainer } = options
  const activeId = activeLayerInfo?.id
  const activeLayer = activeLayerInfo?.layer
  const formTemplate = activeLayerInfo?.formTemplate

  const [formChange, setFormChange] = React.useState<FormChangeType>(null)
  const [formSubmittable, setFormSubmittable] = React.useState(false)
  const [loading, setLoading] = React.useState(false)

  const editForm = React.useRef<FeatureForm | BatchAttributeForm>(null)
  // Sequence guard to prevent race conditions between concurrent render calls
  const renderSeq = React.useRef(0)
  const destroyEditForm = React.useCallback(() => {
    if (editForm.current?.destroy && !editForm.current?.destroyed) {
      editForm.current.destroy()
      setFormChange(null)
    }
  }, [])
  const renderEditForm = React.useCallback(async () => {
    try {
      // Increment sequence
      const seq = ++renderSeq.current
      destroyEditForm()
      const ds = getDataSourceById(activeId)
      const dataSource = getEditDataSource(ds)
      let features: Graphic[]
      if (!activeRecords || activeRecords.length === 0) {
        features = [new Graphic({ layer: activeLayer })]
        const template = activeLayer?.templates?.[0]
        const attributes = {
          ...getLayerDefaultAttributes(activeLayer?.fields),
          ...getCreationAttributes(template)
        }
        const hasCreationAttributes = attributes && Object.keys(attributes).length > 0
        if (hasCreationAttributes) {
          features[0].attributes = attributes
        }
      } else {
        const ids = activeRecords.map((f) => f.getId())
        const result = await dataSource.query({
          objectIds: ids,
          returnGeometry: true,
          notAddFieldsToClient: true,
          outFields: ['*']
        })
        const fullRecords = (result?.records || []) as FeatureDataRecord[]
        features = await Promise.all(fullRecords.map(async (fullRecord) => await dataSourceUtils.changeToJSAPIGraphic(fullRecord.feature)))
      }
      const originFields = activeLayer.fields
      if (!originFields || activeLayer.loadStatus !== 'loaded') {
        // For arcade data source, the layer's fields may be filtered by the arcade script.
        // If the layer is not loaded, the FeatureForm will load the layer and the fields will be all fields.
        // So we need to load the layer first and then set the original fields back to the layer.
        await activeLayer.load()
        if (originFields && originFields.length > 0) {
          activeLayer.set({'fields': originFields})
        }
      }
      // Squence guard before creating the form
      if (seq !== renderSeq.current) return
      const container = document && document.createElement('div')
      editContainer.current.appendChild(container)
      if (features.length > 1) {
        // Keep form graphics isolated from data source graphics and their origin/source layers.
        const featureCollection = new Collection(features.map(feature => new Graphic({
          attributes: { ...feature.attributes },
          geometry: feature.geometry?.clone(),
          layer: activeLayer
        })))
        const batchForm = new BatchAttributeForm({
          container: container,
          features: featureCollection,
          layerInfos: [{
            layer: activeLayer,
            formTemplate
          }],
          timeZone: getTimezone(dataSource)
        })
        editForm.current = batchForm
        batchForm.on('value-change', (changedValue) => {
          const submittable = batchForm.viewModel.valid
          const change = batchForm.viewModel.userHasChangedValues ? FormChangeType.Normal : FormChangeType.Arcade
          setFormChange(change)
          setFormSubmittable(submittable)
        })
      } else if (features.length === 1) {
        const feature = features[0]
        const featureForm = new FeatureForm({
          container: container,
          feature: features[0],
          layer: activeLayer,
          formTemplate,
          timeZone: getTimezone(dataSource)
        })
        editForm.current = featureForm
        featureForm.on('value-change', (changedValue) => {
          const uniqueIdFields = dataSource.getUniqueIdFields() || []
          const idField = dataSource.getIdField()
          const { fieldName } = changedValue
          // Exclude cases where the 'value-change' is caused by dataSource select.
          // If the changed field has an idField, the change is caused by dataSource select change.
          if (uniqueIdFields.includes(fieldName) || fieldName === idField) return
          const submittable = featureForm.viewModel.submittable
          const originalFormValues = feature.attributes
          const newFormValues = featureForm.viewModel.getValues()
          let change: FormChangeType = null
          if (newFormValues) {
            const arcadeFields = getFlatFormElements(featureForm.viewModel.formTemplate?.elements || [])
              .map(e => e.type === 'field' && e.valueExpression && e.fieldName).filter(v => !!v) || []
            for (const key in newFormValues) {
              if (originalFormValues?.[key] !== newFormValues[key]) {
                const isArcade = arcadeFields.includes(key)
                if (isArcade && !change) {
                  change = FormChangeType.Arcade
                }
                if (!isArcade) {
                  change = FormChangeType.Normal
                break
                }
              }
            }
          }
          setFormChange(change)
          setFormSubmittable(submittable)
        })
      }
    } catch (err) {
      console.error(err)
    }
  }, [activeRecords, activeId, activeLayer, destroyEditForm, editContainer, formTemplate])

  const saveForm = React.useCallback(async () => {
    const form = editForm.current
    if (!form) return
    let edits: Edits = {}
    if (form instanceof BatchAttributeForm) {
      if (!form.viewModel.valid) return
      const updateFeatures = getBatchUpdatedFeatures(form)
      edits = {
        updateFeatures
      }
    } else if (form instanceof FeatureForm) {
      if (!form.viewModel.submittable) return
      const newFeature = form.feature
      if (!newFeature) return
      if (newFeature?.geometry) {
        newFeature.geometry = null
      }
      const updated = form.getValues()
      Object.keys(updated).forEach((name) => {
        newFeature.attributes[name] = updated[name]
      })
      edits = {
        updateFeatures: [newFeature]
      }
    }
    setLoading(true)
    setFormChange(null)
    try {
      await applyAttributeUpdates(activeLayerInfo, edits)
      const ds = activeLayerInfo.dataSource
      let updateEdits = edits
      if (edits.updateFeatures.length > 1) {
        try {
          const features = Array.isArray(edits.updateFeatures) ? edits.updateFeatures : edits.updateFeatures.toArray()
          const updateIds = features.map((f: Graphic) => f.getObjectId())
          const result = await ds.query({
            objectIds: updateIds,
            outFields: ['*'],
            returnGeometry: false
          })
          const updateFeatures = (result?.records || []).map((r: FeatureDataRecord) => r.feature as Graphic)
          updateEdits = { updateFeatures }
        } catch (e) {
          console.error(e)
        }
      }
      updateDataSourceAfterEdit(ds, updateEdits)
      const subtypeGroupLayerDs = ds.type === DataSourceTypes.SubtypeSublayer ? (ds as SubtypeSublayerDataSource).parentDataSource : null
      if (subtypeGroupLayerDs) {
        updateDataSourceAfterEdit(subtypeGroupLayerDs, edits)
      }
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
    return true
  }, [activeLayerInfo])

  const addForm = React.useCallback(async () => {
    const featureForm = editForm.current as FeatureForm
    const formViewModel = featureForm?.viewModel
    const submittable = formViewModel?.submittable
    const addFeature = formViewModel?.feature
    if (submittable && addFeature) {
      const updated = featureForm.getValues()
      addFeature.attributes = updated
      const edits = {
        addFeatures: [addFeature]
      }
      setLoading(true)
      setFormChange(null)
      try {
        await applyAttributeUpdates(activeLayerInfo, edits)
        const ds = activeLayerInfo.dataSource
        updateDataSourceAfterEdit(ds, edits)
        const subtypeGroupLayerDs = ds.type === DataSourceTypes.SubtypeSublayer ? (ds as SubtypeSublayerDataSource).parentDataSource : null
        if (subtypeGroupLayerDs) {
          updateDataSourceAfterEdit(subtypeGroupLayerDs, edits)
        }
      } catch (e) {
        console.error(e)
      }
      setLoading(false)
      return true
    }
  }, [activeLayerInfo])

  const deleteForm = React.useCallback(async () => {
    const form = editForm.current
    if (!form) return
    let edits: Edits = {}
    if (form instanceof FeatureForm) {
      const objectId = form.feature.getObjectId()
      edits = {
        deleteFeatures: [{
          objectId: typeof objectId === 'number' ? objectId : parseInt(objectId),
        }]
      }
    } else if (form instanceof BatchAttributeForm) {
      const objectIds = form.features.map(f => f.getObjectId()).toArray()
      edits = {
        deleteFeatures: objectIds.map(objectId => ( {objectId: typeof objectId === 'number' ? objectId : parseInt(objectId) }))
      }
    }
    setLoading(true)
    setFormChange(null)
    try {
      await applyAttributeUpdates(activeLayerInfo, edits)
      const ds = activeLayerInfo.dataSource
      updateDataSourceAfterEdit(activeLayerInfo.dataSource, edits)
      const subtypeGroupLayerDs = ds.type === DataSourceTypes.SubtypeSublayer ? (ds as SubtypeSublayerDataSource).parentDataSource : null
      if (subtypeGroupLayerDs) {
        updateDataSourceAfterEdit(subtypeGroupLayerDs, edits)
      }
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
    return true
  }, [activeLayerInfo])

  const timer = React.useRef<number>(null)
  React.useEffect(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (activeId && activeLayer && editContainer.current) {
        renderEditForm()
      } else {
        destroyEditForm()
      }
    }, 500)
  }, [activeId, activeLayer, sourceVersion, editContainer, destroyEditForm, renderEditForm, activeRecords?.length])

  // JSAPI bug: FeatureForm's value-change not work for the first time due to deps loading.
  // Below code load the deps in advance to avoid the bug.
  React.useEffect(() => {
    const featureForm = new FeatureForm()
    featureForm.destroy()
  }, [])

  return { loading, formChange, formSubmittable, saveForm, addForm, deleteForm }
}

export default useFeatureForm
