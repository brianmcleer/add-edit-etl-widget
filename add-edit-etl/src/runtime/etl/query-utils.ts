/**
 * Query helpers for the load step: safe where clauses and cancellation.
 *
 * Kept free of jimu and SDK imports so the test suite runs them in plain Node.
 *
 *  - Field names in a where clause must be plain names (letters, digits,
 *    underscore, optionally dot-qualified). Anything else is refused.
 *  - Text values are quoted with single quotes doubled.
 *  - Number values must be finite numbers; anything else is left out of the
 *    clause instead of being pasted into the SQL.
 *  - Long work takes an AbortSignal. A cancelled request rejects with an
 *    AbortError, which callers treat as "stopped", never as a failure.
 */

const FIELD_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/

/** True for a plain field name that is safe to put in a where clause. */
export function isPlainFieldName (name: unknown): name is string {
  return typeof name === 'string' && FIELD_NAME_RE.test(name)
}

/** SQL literal for one value, or null when the value cannot be used safely. */
export function sqlLiteral (v: unknown, isString: boolean): string | null {
  if (v === null || v === undefined) return null
  if (isString) return "'" + String(v).replace(/'/g, "''") + "'"
  let n = NaN
  if (typeof v === 'number') n = v
  else if (typeof v === 'string' && v.trim() !== '') n = Number(v.trim())
  return Number.isFinite(n) ? String(n) : null
}

/** `FIELD IN (a,b,c)` built from the usable values, or null when none are usable. */
export function keyInClause (field: string, values: unknown[], isString: boolean): string | null {
  if (!isPlainFieldName(field)) throw new Error('Refusing to query on a field name that is not a plain name.')
  const literals = values.map(v => sqlLiteral(v, isString)).filter((s): s is string => s !== null)
  return literals.length ? `${field} IN (${literals.join(',')})` : null
}

/** An Error the SDK and fetch would recognise as a cancellation. */
export function abortError (): Error {
  const e = new Error('Aborted')
  e.name = 'AbortError'
  return e
}

/**
 * True when the error means the work was stopped, not that it failed: an
 * AbortError (ours, the SDK's or fetch's), or a view goTo() that a newer
 * navigation replaced before it started ('view:goto-interrupted').
 */
export function isAbortError (e: unknown): boolean {
  const name = !!e && typeof e === 'object' ? (e as any).name : undefined
  return name === 'AbortError' || name === 'view:goto-interrupted'
}

/** Stop here if the work was cancelled. */
export function throwIfAborted (signal?: AbortSignal | null): void {
  if (signal?.aborted) throw abortError()
}

/** Minimal shape of the FeatureLayer calls used for key matching. */
export interface KeyQueryLayer {
  objectIdField?: string
  createQuery: () => any
  queryFeatures: (query: any, options?: { signal?: AbortSignal }) => Promise<{ features?: Array<{ attributes?: Record<string, unknown> }> }>
}

/**
 * Query the target service for existing features whose key field matches any
 * incoming key, returning key -> objectId. Batched IN clauses keep the where
 * length sane.
 *
 * The query starts from layer.createQuery() for the layer's other settings, but
 * the where clause is the key match alone, on purpose: upsert must see rows that
 * a layer filter hides, or it inserts a second row with the same key.
 */
export async function fetchExistingKeys (
  layer: KeyQueryLayer,
  keyField: string,
  keys: unknown[],
  keyIsString: boolean,
  signal?: AbortSignal
): Promise<Map<string, number | string>> {
  const found = new Map<string, number | string>()
  const oidField = layer.objectIdField || 'OBJECTID'
  const unique = Array.from(new Set(keys.filter(k => k !== null && k !== undefined && k !== '').map(k => String(k))))
  const batchSize = 300
  for (let i = 0; i < unique.length; i += batchSize) {
    throwIfAborted(signal)
    const where = keyInClause(keyField, unique.slice(i, i + batchSize), keyIsString)
    if (!where) continue
    const q = layer.createQuery()
    q.where = where
    q.outFields = [oidField, keyField]
    q.returnGeometry = false
    const res = await layer.queryFeatures(q, signal ? { signal } : undefined)
    for (const f of res?.features || []) {
      const k = f.attributes?.[keyField]
      const oid = f.attributes?.[oidField] as number | string | null | undefined
      if (k !== null && k !== undefined && oid !== null && oid !== undefined && !found.has(String(k))) {
        found.set(String(k), oid)
      }
    }
  }
  return found
}
