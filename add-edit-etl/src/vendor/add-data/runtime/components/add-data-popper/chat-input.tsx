/** @jsx jsx */
import { React, jsx, css } from 'jimu-core'
import { AdvancedSelect, Button, Loading, LoadingType, type AdvancedSelectItem } from 'jimu-ui'

interface ChatLayerSelectProps {
  label: string
  options: AdvancedSelectItem[]
  selectedValues: AdvancedSelectItem[]
  isLoading: boolean
  isMultiple?: boolean
  translate: (id: string) => string
  onChange: (items: AdvancedSelectItem[]) => void
}

export const ChatLayerSelect = (props: ChatLayerSelectProps): React.ReactElement => {
  const { label, options, selectedValues, isLoading, isMultiple = false, translate, onChange } = props
  return <div className='chat-input-field' aria-busy={isLoading}>
    <div className='url-input-label'>{label}</div>
    <AdvancedSelect
      className='w-100'
      size='sm'
      aria-label={label}
      placeholder={isMultiple ? translate('selectLayersToAdd') : 'Select one option'}
      staticValues={options}
      selectedValues={selectedValues}
      onChange={onChange}
      isMultiple={isMultiple}
      isEmptyOptionHidden
      hideBottomTools
      autoWidth
      sortList={false}
      disabled={isLoading || !options.length}
    />
    {isLoading && <div className='chat-input-loading' role='status' aria-label={translate('loading')}><Loading type={LoadingType.Donut} width={16} height={16} /></div>}
    {!isLoading && !options.length && <div className='chat-input-empty' role='status'>{translate('noAvailableLayers')}</div>}
  </div>
}

interface ChatInputActionsProps {
  disabled: boolean
  onConfirm: () => void
  translate: (id: string) => string
}

export const ChatInputActions = (props: ChatInputActionsProps): React.ReactElement => {
  const { disabled, onConfirm, translate } = props
  return <div className='chat-input-actions'>
    <Button size='sm' type='primary' disabled={disabled} onClick={onConfirm}>{translate('ok')}</Button>
  </div>
}

export const chatInputStyle = css`
  border: 0;
  padding: 0;
  margin: 0 0 12px;
  min-width: 0;
  width: 100%;
  color: var(--sys-color-surface-background-text);
  .url-input-label {
    font-size: 13px;
    margin-bottom: 8px;
  }
  .chat-input-field {
    min-width: 0;
    margin-bottom: 12px;
  }
  .chat-input-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 12px;
  }
  .chat-input-loading {
    position: relative;
    height: 24px;
  }
  .chat-input-empty {
    margin-top: 8px;
    color: var(--sys-color-surface-background-hint);
  }
  .chat-input-error {
    margin-bottom: 8px;
    overflow-wrap: anywhere;
  }
`
