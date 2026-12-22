import { clearCheckpoint, defaultSettings, loadCheckpoint, saveCheckpoint, decodeTemplate7mpx, defaultConfig, importConfigJSON, parseTemplateFile, templateDraft } from '../src/domain/logic';

const config = defaultConfig();
const level = config.levels[0]!;
const chip = config.chips.denominations[0]!;

describe('untrusted tournament rules', () => {
  it.each([
    ['small blind', { levels: [level, { ...level, id: 'b', smallBlind: {} }] }],
    ['big blind', { levels: [{ ...level, bigBlind: '200' }] }],
    ['missing blind', { levels: [{ ...level, bigBlind: undefined }] }],
    ['ante', { levels: [{ ...level, ante: -1 }] }],
    ['label', { levels: [{ ...level, label: {} }] }],
    ['malformed level among valid levels', { levels: [level, null] }],
    ['duplicate level IDs', { levels: [level, level] }],
    ['chip list', { chips: { denominations: null } }],
    ['chip value', { chips: { denominations: [{ ...chip, value: 0 }] } }],
    ['chip label', { chips: { denominations: [{ ...chip, label: [] }] } }],
    ['color up', { chips: { colorUpSchedule: [{ levelIndex: 2, denomId: {} }] } }],
    ['payout mode', { payout: { ...config.payout, mode: 'custom' } }],
    ['rake', { payout: { ...config.payout, rakePercent: [] } }],
    ['rebuy switch', { rebuy: { enabled: 'false' } }],
    ['rebuy mode', { rebuy: { limitType: 'never' } }],
    ['rebuy cost', { rebuy: { rebuyCost: -1 } }],
    ['add-on chips', { addOn: { chips: {} } }],
    ['late registration', { lateRegistration: { levelLimit: [] } }],
    ['seats per table', { multiTable: { seatsPerTable: 0 } }],
    ['legacy table capacity', { tables: [{ id: 't', name: 'T', seats: 500, playerIds: [] }] }],
    ['seat', { tables: [{ id: 't', name: 'T', seats: [{ seatNumber: 1, playerId: null }, null] }] }],
  ])('rejects invalid %s before preview or normalization', (_, overrides) => {
    const raw = { ...config, ...overrides };
    expect(decodeTemplate7mpx(JSON.stringify({ fmt: '7mpx', v: 1, kind: 'template', payload: raw }))).toBeNull();
    expect(parseTemplateFile(JSON.stringify({ name: 'A', config: raw }))).toBeNull();
    expect(parseTemplateFile(JSON.stringify(raw))).toBeNull();
    expect(importConfigJSON(JSON.stringify(raw))).toBeNull();
    expect(templateDraft(raw as typeof config)).toBeNull();
  });

  it('retains a partial legacy configuration and old table layout', () => {
    const raw = { name: 'T', levels: [level], players: [{ id: 'p', name: 'Test' }],
      tables: [{ id: 't', name: 'T', seats: 6, playerIds: ['p'] }], rebuy: { enabled: true } };
    const restored = parseTemplateFile(JSON.stringify(raw))!.config;
    expect(restored.rebuy.rebuyChips).toBe(config.startingChips);
    expect(restored.tables?.[0]?.seats[0]?.playerId).toBe('p');
  });
});

it('accepts fractional minutes from an older level or rebuy editor', () => {
  const seconds = 4.1 * 60;
  const draft = { ...config, levels: [{ ...level, durationSeconds: seconds }], rebuy: { ...config.rebuy, timeLimit: seconds } };
  const restored = parseTemplateFile(JSON.stringify(draft))?.config;
  expect(restored?.levels[0]?.durationSeconds).toBeCloseTo(246);
  expect(restored?.rebuy.timeLimit).toBeCloseTo(246);
});

it('preserves long local schedules without raising the external import limit', () => {
  const levels = Array.from({ length: 201 }, (_, i) => ({ ...level, id: String(i) }));
  const draft = { ...config, levels };
  try {
    saveCheckpoint({ version: 1, config: draft, settings: defaultSettings(), savedAt: new Date().toISOString(),
      timer: { currentLevelIndex: 200, remainingSeconds: 30 } });
    expect(loadCheckpoint()?.config.levels).toHaveLength(201);
    expect(loadCheckpoint()?.timer.currentLevelIndex).toBe(200);
    expect(importConfigJSON(JSON.stringify(draft))).toBeNull();
  } finally {
    clearCheckpoint();
  }
});
