/**
 * Esri check (December 2026): safe where clauses, cancellation, reduced motion,
 * a screen reader announcement for results, and no hard-coded user-facing errors.
 * Runs in plain Node; the source checks read the files as text.
 */
import * as fs from 'fs'
import * as path from 'path'
import {
  isPlainFieldName, sqlLiteral, keyInClause, isAbortError, abortError, throwIfAborted, fetchExistingKeys
} from '../src/runtime/etl/query-utils'
import defaultMessages from '../src/runtime/translations/default'

const src = (rel: string): string => fs.readFileSync(path.join(__dirname, '..', 'src', rel), 'utf8')

describe('where clause values', () => {
  it('accepts plain field names only', () => {
    expect(isPlainFieldName('PARCEL_ID')).toBe(true)
    expect(isPlainFieldName('dbo.Parcels.PARCEL_ID')).toBe(true)
    expect(isPlainFieldName('1=1 OR PARCEL_ID')).toBe(false)
    expect(isPlainFieldName('PARCEL ID')).toBe(false)
    expect(isPlainFieldName("ID'; DROP")).toBe(false)
    expect(isPlainFieldName('')).toBe(false)
    expect(isPlainFieldName(undefined)).toBe(false)
  })

  it('quotes text with single quotes doubled', () => {
    expect(sqlLiteral("O'Brien", true)).toBe("'O''Brien'")
    expect(sqlLiteral("x') OR ('1'='1", true)).toBe("'x'') OR (''1''=''1'")
  })

  it('only lets real numbers into a numeric clause', () => {
    expect(sqlLiteral(12, false)).toBe('12')
    expect(sqlLiteral(' 7 ', false)).toBe('7')
    expect(sqlLiteral('12.5', false)).toBe('12.5')
    expect(sqlLiteral('12abc', false)).toBeNull()
    expect(sqlLiteral('1) OR (1=1', false)).toBeNull()
    expect(sqlLiteral('', false)).toBeNull()
    expect(sqlLiteral(NaN, false)).toBeNull()
    expect(sqlLiteral(Infinity, false)).toBeNull()
    expect(sqlLiteral(true, false)).toBeNull()
    expect(sqlLiteral(null, true)).toBeNull()
  })

  it('builds IN clauses from usable values and refuses unsafe field names', () => {
    expect(keyInClause('ID', [1, '2', 'x', '3) OR (1=1'], false)).toBe('ID IN (1,2)')
    expect(keyInClause('ID', ['x', ''], false)).toBeNull()
    expect(keyInClause('NAME', ["O'Brien", 'Lee'], true)).toBe("NAME IN ('O''Brien','Lee')")
    expect(() => keyInClause('ID = 1 OR ID', [1], false)).toThrow()
  })
})

describe('key lookup query', () => {
  const fakeLayer = (calls: Array<{ q: any, opts: any }>) => ({
    objectIdField: 'OBJECTID',
    createQuery: () => ({ where: 'STATUS = 1' }),
    queryFeatures: async (q: any, opts: any) => {
      calls.push({ q, opts })
      return { features: [{ attributes: { OBJECTID: 10, ID: 1 } }] }
    }
  })

  it('queries by field name, leaves bad numbers out, passes the signal', async () => {
    const calls: Array<{ q: any, opts: any }> = []
    const ac = new AbortController()
    const found = await fetchExistingKeys(fakeLayer(calls), 'ID', [1, '1', 'bad', 2], false, ac.signal)
    expect(calls).toHaveLength(1)
    expect(calls[0].q.where).toBe('ID IN (1,2)')
    expect(calls[0].q.outFields).toEqual(['OBJECTID', 'ID'])
    expect(calls[0].opts.signal).toBe(ac.signal)
    expect(found.get('1')).toBe(10)
  })

  it('makes no request when no key value is usable', async () => {
    const calls: Array<{ q: any, opts: any }> = []
    await fetchExistingKeys(fakeLayer(calls), 'ID', ['bad', 'worse'], false)
    expect(calls).toHaveLength(0)
  })

  it('stops with an AbortError once cancelled', async () => {
    const calls: Array<{ q: any, opts: any }> = []
    const ac = new AbortController()
    ac.abort()
    let err: unknown = null
    try { await fetchExistingKeys(fakeLayer(calls), 'ID', [1], false, ac.signal) } catch (e) { err = e }
    expect(isAbortError(err)).toBe(true)
    expect(calls).toHaveLength(0)
  })
})

describe('cancellation is not failure', () => {
  it('recognises cancelled work', () => {
    expect(isAbortError(abortError())).toBe(true)
    expect(isAbortError({ name: 'view:goto-interrupted' })).toBe(true)
    expect(isAbortError(new Error('query failed'))).toBe(false)
    expect(isAbortError(null)).toBe(false)
    expect(() => throwIfAborted(undefined)).not.toThrow()
  })

  it('load panel cancels its work on unmount and ignores cancellations', () => {
    const s = src('runtime/components/load-panel.tsx')
    expect(s).toContain('loadAbort.current?.abort()')
    expect(s).toContain('qaAbort.current?.abort()')
    expect(s).toContain('signal: ac.signal')
    expect(s).toContain('if (isAbortError(e))')
  })

  it('zoom passes a signal to the extent query and the map, and ignores cancellations', () => {
    const s = src('runtime/widget.tsx')
    expect(s).toContain('queryExtent(q, { signal })')
    expect(s).toMatch(/goTo\([^\n]*\{ signal \}\)/)
    expect(s).toContain('zoomAbort.current?.abort()')
    expect(s).toContain('if (isAbortError(e)) return')
  })

  it('load stops between chunks and rethrows a cancelled key lookup', () => {
    const s = src('runtime/etl/apply.ts')
    expect(s).toContain('throwIfAborted(options.signal)')
    expect(s).toContain('if (isAbortError(e)) throw e')
  })
})

describe('accessibility', () => {
  it('stops the progress animation under prefers-reduced-motion', () => {
    const s = src('runtime/components/load-panel.tsx')
    expect(s).toContain('@media (prefers-reduced-motion: reduce)')
    expect(s).toMatch(/indeterminate \.pc-fill \{ animation: none/)
  })

  it('announces load and data check results in a live region', () => {
    const s = src('runtime/components/load-panel.tsx')
    expect(s).toMatch(/role='status' aria-live='polite' aria-atomic='true'>\{announcement\}/)
    expect(s).toContain("setAnnouncement(translate('loadDone'")
    expect(s).toContain("setAnnouncement(translate('qaTitle'")
  })
})

describe('user-facing errors come from translations', () => {
  const keys = ['noEditableTarget', 'keyQueryFailed', 'invalidKeyField', 'noKeyMatch', 'xmlNotValid', 'xmlNotMapping']

  it('defines every new message', () => {
    for (const k of keys) expect(typeof (defaultMessages as any)[k]).toBe('string')
  })

  it('has no hard-coded English errors left in the load and XML code', () => {
    const apply = src('runtime/etl/apply.ts')
    const xml = src('runtime/etl/xml.ts')
    expect(apply).not.toContain("'Could not")
    expect(apply).not.toContain('`No existing feature')
    expect(xml).not.toContain("new Error('The file")
    expect(xml).not.toContain("new Error('Not a field")
  })

  it('keeps the new messages free of ICU tags and em dashes', () => {
    for (const k of keys) {
      const v = (defaultMessages as any)[k] as string
      expect(v).not.toMatch(/[<>]/)
      expect(v).not.toContain('\u2014')
    }
  })
})
