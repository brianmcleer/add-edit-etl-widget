/** @jsx jsx */
import { React, jsx, css, classNames, loadArcGISJSAPIModule } from 'jimu-core'
import { Popper, PanelHeader, TextInput, Loading, LoadingType, Button, Tooltip, Radio, Label, Dropdown, DropdownButton, DropdownMenu, DropdownItem, Select, Option } from 'jimu-ui'
import { SearchOutlined } from 'jimu-icons/outlined/editor/search'

import type { WmtsSelectionOptions } from '../../wmts-utils'
import { ChatLayerSelect, ChatInputActions } from './chat-input'

const { useState, useMemo, useRef, useEffect, useCallback } = React
const WMTS_POPPER_DEFAULT_SIZE = { width: 240, height: 600 }

interface WmtsTileMatrixSetInfo { id: string, title?: string }
interface WmtsSublayerInfo { id: string, title?: string, tileMatrixSets: WmtsTileMatrixSetInfo[] }

export interface WmtsLayerSelectorContentProps {
  presentation?: 'popper' | 'chat'
  chatStep?: { type: 'layer', onConfirm: (layerId: string) => void } | { type: 'matrixSet', layerId: string }
  url: string
  translate: (id: string, values?: any) => string
  onConfirm: (options: WmtsSelectionOptions) => void
  onClose?: () => void
  onError: (message: string) => void
  failedToFetchMessage: string
}

export interface WmtsLayerPopperProps extends WmtsLayerSelectorContentProps {
  onClose: () => void
  open: boolean
  reference: React.RefObject<HTMLElement>
}

export const WmtsLayerSelectorContent = (props: WmtsLayerSelectorContentProps): React.ReactElement => {
  const { url, translate, onConfirm, onClose, onError, failedToFetchMessage, presentation = 'popper', chatStep } = props
  const fixedLayerId = presentation === 'chat' && chatStep?.type === 'matrixSet' ? chatStep.layerId : null
  const [isLoading, setIsLoading] = useState(false)
  const [sublayers, setSublayers] = useState<WmtsSublayerInfo[]>([])
  const [searchText, setSearchText] = useState('')
  const [selectedSublayerId, setSelectedSublayerId] = useState<string>(null)
  const [selectedTileMatrixSetId, setSelectedTileMatrixSetId] = useState<string>(null)
  const lastUrlRef = useRef<string>(null)

  const fetchWmtsSublayers = useCallback(async (serviceUrl: string) => {
    setIsLoading(true)
    try {
      const WMTSLayer = await loadArcGISJSAPIModule('esri/layers/WMTSLayer') as typeof __esri.WMTSLayer
      const layer = new WMTSLayer({ url: serviceUrl })
      await layer.load()
      const nextSublayers = (layer.sublayers?.toArray() || [])
        .filter((sublayer) => sublayer?.id != null)
        .map((sublayer) => ({
          id: sublayer.id,
          title: (sublayer as any).title,
          tileMatrixSets: ((sublayer as any).tileMatrixSets?.toArray?.() || [])
            .filter((tileMatrixSet) => !!tileMatrixSet?.id)
            .map((tileMatrixSet) => ({ id: `${tileMatrixSet.id}`, title: tileMatrixSet.title }))
        }))
        .filter((sublayer) => sublayer.tileMatrixSets.length > 0)
      if (!nextSublayers.length) throw new Error('NoSublayers')
      const fixedSublayer = nextSublayers.find(sublayer => sublayer.id === fixedLayerId)
      if (fixedLayerId && !fixedSublayer) throw new Error('LayerUnavailable')
      setSublayers(nextSublayers)
      setSelectedSublayerId(fixedLayerId || (nextSublayers.length === 1 ? nextSublayers[0].id : null))
      setSelectedTileMatrixSetId((fixedSublayer || nextSublayers[0]).tileMatrixSets[0]?.id || null)
      lastUrlRef.current = serviceUrl
    } catch (err) {
      onError(failedToFetchMessage)
      if (presentation === 'popper') onClose?.()
    } finally {
      setIsLoading(false)
    }
  }, [failedToFetchMessage, fixedLayerId, onClose, onError, presentation])

  useEffect(() => {
    if (!url) return
    setSearchText('')
    if (url !== lastUrlRef.current) {
      setSublayers([])
      setSelectedSublayerId(null)
      setSelectedTileMatrixSetId(null)
      void fetchWmtsSublayers(url)
    }
  }, [url, fetchWmtsSublayers])

  const filteredSublayers = useMemo(() => {
    const keyword = searchText.trim().toLowerCase()
    if (!keyword) return sublayers
    return sublayers.filter((sublayer) => (sublayer.title?.toLowerCase() || '').includes(keyword) || sublayer.id.includes(keyword))
  }, [sublayers, searchText])
  const selectedSublayer = useMemo(() => sublayers.find((sublayer) => sublayer.id === selectedSublayerId) || null, [selectedSublayerId, sublayers])
  const tileMatrixSetSourceSublayer = fixedLayerId ? selectedSublayer : selectedSublayer || sublayers[0] || null
  useEffect(() => {
    if (!tileMatrixSetSourceSublayer) {
      setSelectedTileMatrixSetId(null)
      return
    }
    if (!tileMatrixSetSourceSublayer.tileMatrixSets.some((tileMatrixSet) => tileMatrixSet.id === selectedTileMatrixSetId)) {
      setSelectedTileMatrixSetId(tileMatrixSetSourceSublayer.tileMatrixSets[0]?.id || null)
    }
  }, [tileMatrixSetSourceSublayer, selectedTileMatrixSetId])
  const selectedTileMatrixSet = useMemo(() => tileMatrixSetSourceSublayer?.tileMatrixSets.find((tileMatrixSet) => tileMatrixSet.id === selectedTileMatrixSetId) || null, [tileMatrixSetSourceSublayer, selectedTileMatrixSetId])

  const layerOptions = useMemo(() => sublayers.map(sublayer => ({
    value: sublayer.id, label: sublayer.title || sublayer.id
  })), [sublayers])

  if (presentation === 'chat') {
    return <div>
      {chatStep?.type !== 'matrixSet' && <ChatLayerSelect label={translate('selectLayerToAdd')} options={layerOptions}
        selectedValues={layerOptions.filter(option => option.value === selectedSublayerId)}
        isLoading={isLoading} translate={translate}
        onChange={items => { setSelectedSublayerId(items[0] ? String(items[0].value) : null) }} />}
      {chatStep?.type !== 'layer' && <div className='chat-input-field' aria-busy={isLoading}>
        <div className='url-input-label'>{translate('selectTileMatrixSet')}</div>
        <Select size='sm' value={selectedTileMatrixSetId ?? ''} disabled={isLoading || !tileMatrixSetSourceSublayer}
          placeholder='Select one option' aria-label={translate('selectTileMatrixSet')}
          onChange={(_, value) => { setSelectedTileMatrixSetId(String(value)) }}>
          {tileMatrixSetSourceSublayer?.tileMatrixSets.map(tileMatrixSet => <Option key={tileMatrixSet.id} value={tileMatrixSet.id}>
            {tileMatrixSet.title || tileMatrixSet.id}
          </Option>)}
        </Select>
        {chatStep?.type === 'matrixSet' && isLoading && <div className='chat-input-loading' role='status' aria-label={translate('loading')}>
          <Loading type={LoadingType.Donut} width={16} height={16} />
        </div>}
        {chatStep?.type === 'matrixSet' && !isLoading && !selectedSublayer && <div className='chat-input-empty' role='status'>{translate('noAvailableLayers')}</div>}
      </div>}
      <ChatInputActions disabled={isLoading || !selectedSublayer || (chatStep?.type !== 'layer' && !selectedTileMatrixSet)} onConfirm={() => {
        if (!selectedSublayer || isLoading) return
        if (chatStep?.type === 'layer') {
          chatStep.onConfirm(selectedSublayer.id)
          return
        }
        if (!selectedTileMatrixSet) return
        onConfirm({ wmtsLayerId: selectedSublayer.id, wmtsTileMatrixSetId: selectedTileMatrixSetId, sourceLabel: selectedSublayer.title || selectedSublayer.id })
      }} translate={translate} />
    </div>
  }

  return <div className='wmts-layer-content'>
    <div className='url-input-label'>{translate('selectLayerToAdd')}</div>
    <TextInput className='wmts-layer-search' allowClear prefix={<SearchOutlined size='s' />} value={searchText} onChange={(evt) => { setSearchText(evt.target.value) }} placeholder={translate('SearchLabel')} />
    <div className='wmts-layer-list' role='radiogroup' aria-label={translate('selectLayerToAdd')}>
      {isLoading && <div className='wmts-layer-loading'><Loading className='wmts-layer-loading-spinner' type={LoadingType.Donut} width={24} height={24} /></div>}
      {!isLoading && filteredSublayers.length === 0 && <div className='wmts-layer-empty'>{translate('noAvailableLayers')}</div>}
      {!isLoading && filteredSublayers.map((sublayer) => {
        const label = sublayer.title || sublayer.id
        const selected = sublayer.id === selectedSublayerId
        return <Tooltip key={sublayer.id} title={label} enterDelay={1000} enterNextDelay={1000}>
          <Label className={classNames('wmts-layer-item', { selected })}>
            <Radio style={{ cursor: 'pointer' }} name='wmts-sublayer' className='mr-2' checked={selected} onChange={() => { setSelectedSublayerId(sublayer.id) }} />
            <span className='wmts-layer-item-label'>{label}</span>
          </Label>
        </Tooltip>
      })}
    </div>
    <div className='url-input-label mt-3'>{translate('selectTileMatrixSet')}</div>
    <Dropdown menuRole='listbox' activeIcon className='w-100' aria-label={translate('selectTileMatrixSet')}>
      <DropdownButton size='sm' className='text-left'>{selectedTileMatrixSet?.title || selectedTileMatrixSet?.id || ''}</DropdownButton>
      <DropdownMenu>{tileMatrixSetSourceSublayer?.tileMatrixSets.map((tileMatrixSet) => {
        const label = tileMatrixSet.title || tileMatrixSet.id
        return <DropdownItem key={tileMatrixSet.id} active={tileMatrixSet.id === selectedTileMatrixSetId} onClick={() => { setSelectedTileMatrixSetId(tileMatrixSet.id) }}>{label}</DropdownItem>
      })}</DropdownMenu>
    </Dropdown>
    <div className='wmts-layer-actions'>
      <Button type='primary' className='w-100 mb-2' disabled={!selectedSublayer || !selectedTileMatrixSetId} onClick={() => { onConfirm({ wmtsLayerId: selectedSublayer.id, wmtsTileMatrixSetId: selectedTileMatrixSetId, sourceLabel: selectedSublayer.title || selectedSublayer.id }) }}>{translate('ok')}</Button>
      <Button className='w-100' onClick={onClose}>{translate('cancel')}</Button>
    </div>
  </div>
}

export const WmtsLayerPopper = (props: WmtsLayerPopperProps) => {
  const { open, reference, translate, ...contentProps } = props
  const [referenceSize, setReferenceSize] = useState(WMTS_POPPER_DEFAULT_SIZE)
  const updateReferenceSize = useCallback(() => {
    const rect = reference?.current?.getBoundingClientRect()
    if (rect?.width && rect?.height) setReferenceSize({ width: Math.round(rect.width), height: Math.round(rect.height) })
  }, [reference])
  useEffect(() => {
    if (!open) return
    updateReferenceSize()
    if (!reference?.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => { updateReferenceSize() })
    observer.observe(reference.current)
    return () => { observer.disconnect() }
  }, [open, reference, updateReferenceSize])
  if (!open) return null
  return <Popper open={open} toggle={contentProps.onClose} reference={reference} placement='top-start' offsetOptions={[0, -referenceSize.height]} css={wmtsPopperStyle} autoFocus={false} trapFocus={false} forceLatestFocusElements>
    <div className='wmts-layer-popper' style={{ width: referenceSize.width, height: referenceSize.height }}>
      <PanelHeader title={translate('addLayer')} className='p-4' showClose={false} level={1} />
      <WmtsLayerSelectorContent {...contentProps} translate={translate} />
    </div>
  </Popper>
}

export const wmtsPopperStyle = css`
  z-index: 2;
  background: none;
  border: none;
  box-shadow: none;
  overflow: visible;

  .wmts-layer-popper {
    color: var(--sys-color-surface-overlay-text);
    display: flex;
    flex-direction: column;
    background: var(--sys-color-surface-overlay);
    border-width: 1px;
    border-style: solid;
    border-color: var(--sys-color-divider-secondary);
    border-radius: var(--sys-shape-2);
    box-shadow: var(--sys-shadow-2);

    .panel-header {
      .title {
        color: var(--sys-color-surface-overlay-text);
      }

      .jimu-btn {
        color: var(--sys-color-action-text);
      }
    }

    .url-input-label {
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 8px;
      color: var(--sys-color-surface-overlay-text);
    }
  }

  .wmts-layer-content {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    padding: 0 16px 16px 16px;

    .wmts-layer-search {
      .input-wrapper {
        border-bottom: none;
        border-bottom-left-radius: 0px;
        border-bottom-right-radius: 0px;
      }
    }
  }

  .wmts-layer-list {
    border: 1px solid var(--sys-color-divider-primary);
    border-radius: var(--sys-shape-1);
    border-top-left-radius: 0;
    border-top-right-radius: 0;
    max-height: 130px;
    overflow-y: auto;
    margin-bottom: 4px;
    position: relative;
  }

  .dropdown {
    width: 100%;
    margin-bottom: 4px;
  }

  .wmts-layer-item {
    width: 100%;
    display: flex;
    align-items: center;
    padding: 8px 10px;
    color: inherit;
    text-align: left;
    cursor: pointer;
    margin-bottom: 0;

    &:hover {
      background: var(--sys-color-state-hover);
    }

    &.selected {
      background: var(--sys-color-state-primary-hover);
    }
  }

  .wmts-layer-item-label {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .wmts-layer-loading,
  .wmts-layer-empty {
    min-height: 72px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    color: var(--sys-color-surface-overlay-text);
  }

  .wmts-layer-actions {
    margin-top: auto;
    padding-top: 12px;
  }
`
