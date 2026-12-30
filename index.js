/**
 * Host half: fold every `workspace/changes` announcement of a Session into one ordered
 * list that the Client can read through `useProjection`.
 *
 * The recorded summaries and comparisons stay owned by the shipped
 * `@deepseek-ai/dsh-workspace-changes` service; this unit only carries the coordinates
 * (event sequence and turn) needed to ask that service for them.
 */

/** Projection key shared by the Host fold and the Client panel. */
const PROJECTION_KEY = 'sessionChangeHistory'

/** A list of turn/change-event coordinates can be restored from the projection cache. */
function isEntry(value) {
  return typeof value === 'object'
    && value !== null
    && Number.isSafeInteger(value.seq)
    && value.seq >= 0
    && Number.isSafeInteger(value.turn)
    && value.turn >= 1
}

/** Validate the persisted state and return it unchanged so the cached reference stays stable. */
function parseState(value) {
  if (typeof value !== 'object' || value === null || !Array.isArray(value.entries)) {
    throw new TypeError('sessionChangeHistory state must contain an entries array')
  }
  if (!Number.isSafeInteger(value.inherited) || value.inherited < 0) {
    throw new TypeError('sessionChangeHistory state must contain a non-negative inherited count')
  }
  if (!value.entries.every(isEntry)) {
    throw new TypeError('sessionChangeHistory entries must hold event and turn numbers')
  }
  return value
}

/** Validate the client view: the same ordered entries the panel renders. */
function parseView(value) {
  if (!Array.isArray(value) || !value.every(isEntry)) {
    throw new TypeError('sessionChangeHistory view must be an array of event and turn numbers')
  }
  return value
}

/**
 * One unit per Session: keep the latest `workspace/changes` event of every turn that
 * this Session itself recorded. Fork-inherited events are left out because the Host's
 * live summary records belong to the Session that produced them.
 */
const definition = {
  key: PROJECTION_KEY,
  stateVersion: 1,
  stateSchema: { parse: parseState },
  init: (_header, inheritedEventCount) => ({
    inherited: Number(inheritedEventCount) || 0,
    entries: [],
  }),
  apply: (state, event) => {
    if (event.type !== 'workspace/changes') return state
    if (event.seq < state.inherited) return state
    const turn = event.data && event.data.turn
    if (!Number.isSafeInteger(turn) || turn < 1) return state
    const index = state.entries.findIndex(entry => entry.turn === turn)
    if (index >= 0) {
      if (state.entries[index].seq === event.seq) return state
      const entries = state.entries.slice()
      entries[index] = { seq: event.seq, turn }
      return { ...state, entries }
    }
    return { ...state, entries: [...state.entries, { seq: event.seq, turn }] }
  },
  wire: {
    viewSchema: { parse: parseView },
    view: state => state.entries,
    summary: false,
  },
}

/** Session projections are the only Host service this unit needs. */
export const inject = ['sessionProjections']

/**
 * Register the fold for the lifetime of the plugin.
 * @param ctx - Host context carrying the projection registry.
 */
export async function apply(ctx) {
  await ctx.sessionProjections.register(definition)
}
