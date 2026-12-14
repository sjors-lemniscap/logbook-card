import { describe, expect, test } from 'vitest';
import { Context } from 'home-assistant-js-websocket';
import { HassEntity } from 'home-assistant-js-websocket/dist/types';
import { dropCoveredFallbacks, toHistory, EntityHistoryConfig } from '../src/history';
import { toHiddenRegex, toStateMapRegex } from '../src/config-helpers';
import { ExtendedHomeAssistant, History, StateMap } from '../src/types';
import { stateColorCss } from '../src/entity-helper';

const hass = ({
  locale: { language: 'en' },
  localize: (key: string) => key,
  formatEntityState: (entity: HassEntity) => entity.state,
  formatEntityAttributeValue: (entity: HassEntity, attribute: string) => entity.attributes[attribute],
  formatEntityAttributeName: (_e: HassEntity, attribute: string) => attribute,
} as unknown) as ExtendedHomeAssistant;

const context: Context = { id: 'guid', parent_id: null, user_id: null };

let counter = 0;
const nukiEntry = (state: string, attributes: Record<string, string>, minutesAgo: number): HassEntity => {
  counter++;
  const when = new Date(Date.UTC(2024, 0, 1, 12, 0, 0) - minutesAgo * 60000).toISOString();
  return {
    entity_id: 'sensor.opener_log',
    state,
    attributes: { friendly_name: 'Opener log', ...attributes },
    last_changed: when,
    last_updated: when,
    context,
  };
};

// The single-entity equivalent of the "three copies" keypad configuration.
const keypadStateMap: StateMap[] = [
  {
    value: '*',
    attributes: [{ name: 'completionStatus', value: 'notAuthorized' }],
    label: 'Not authorized keypad code',
    icon: 'mdi:alert-circle',
  },
  {
    value: '*',
    attributes: [{ name: 'action', value: 'ElectricStrikeActuation' }],
    label: 'Opened manually through button',
    icon: 'mdi:button-pointer',
  },
  {
    value: '*',
    attributes: [{ name: 'completionStatus', value: 'invalidCode' }],
    label: 'Invalid keypad code',
    icon: 'mdi:alert-circle',
  },
  {
    value: '*',
    attributes: [
      { name: 'trigger', value: 'code' },
      { name: 'completionStatus', value: 'success' },
    ],
    label: 'Opened with keypad code',
    icon: 'mdi:lock-smart',
  },
  { value: '*', label: 'Opened Keypad', icon: 'mdi:lock-smart' },
];

const buildConfig = (overrides: Partial<EntityHistoryConfig> = {}): EntityHistoryConfig => ({
  entity: 'sensor.opener_log',
  hidden_state_regexp: toHiddenRegex(['unavailable']),
  state_map: toStateMapRegex(keypadStateMap),
  attributes: [{ value: 'authorizationName', label: 'Entry code name' }],
  show_history: true,
  ...overrides,
});

describe('state_map: first matching rule wins', () => {
  test('uses the first rule whose state and attributes match', () => {
    const history = toHistory(
      [
        nukiEntry('Alice', { action: 'Unlock', trigger: 'code', completionStatus: 'success' }, 50),
        nukiEntry('Bob', { action: 'Unlock', trigger: 'code', completionStatus: 'notAuthorized' }, 40),
        nukiEntry('', { action: 'ElectricStrikeActuation', trigger: 'button', completionStatus: 'success' }, 30),
        nukiEntry('Carol', { action: 'Unlock', trigger: 'code', completionStatus: 'invalidCode' }, 20),
        nukiEntry('Dave', { action: 'Unlock', trigger: 'fingerprint', completionStatus: 'success' }, 10),
      ],
      hass,
      buildConfig(),
    );
    expect(history.map(h => h.label)).toEqual([
      'Opened with keypad code',
      'Not authorized keypad code',
      'Opened manually through button',
      'Invalid keypad code',
      'Opened Keypad',
    ]);
    expect(history[2].icon?.icon).toBe('mdi:button-pointer');
  });

  test('a rule with a non matching attribute falls through to the next rule', () => {
    const history = toHistory(
      [nukiEntry('Alice', { action: 'Unlock', trigger: 'code', completionStatus: 'success' }, 10)],
      hass,
      buildConfig({
        state_map: toStateMapRegex([
          { value: '*', attributes: [{ name: 'completionStatus', value: 'failed' }], label: 'nope' },
          { value: '*', label: 'fallback' },
        ]),
      }),
    );
    expect(history[0].label).toBe('fallback');
  });
});

describe('squash keeps entries with a different label apart', () => {
  test('same raw state but a different mapped label is not merged', () => {
    const history = toHistory(
      [
        nukiEntry('Alice', { action: 'Unlock', trigger: 'code', completionStatus: 'success' }, 30),
        nukiEntry('Alice', { action: 'ElectricStrikeActuation', trigger: 'button', completionStatus: 'success' }, 20),
        nukiEntry('Alice', { action: 'Unlock', trigger: 'code', completionStatus: 'success' }, 10),
      ],
      hass,
      buildConfig(),
    );
    expect(history.map(h => h.label)).toEqual([
      'Opened with keypad code',
      'Opened manually through button',
      'Opened with keypad code',
    ]);
  });

  test('same raw state and same label is still merged with summed duration', () => {
    const history = toHistory(
      [nukiEntry('on', {}, 30), nukiEntry('on', {}, 20), nukiEntry('off', {}, 10)],
      hass,
      buildConfig({ state_map: [], attributes: [] }),
    );
    expect(history.map(h => h.state)).toEqual(['on', 'off']);
    expect(history[0].duration).toBe(20 * 60000);
  });
});

describe('deduplicate', () => {
  const twicePerEvent = [
    nukiEntry('1', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Alice' }, 40),
    nukiEntry('2', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Alice' }, 39),
    nukiEntry('3', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Bob' }, 20),
    nukiEntry('4', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Bob' }, 19),
    nukiEntry('5', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Alice' }, 5),
  ];

  test('is off by default', () => {
    expect(toHistory(twicePerEvent, hass, buildConfig())).toHaveLength(5);
  });

  test('collapses consecutive entries that render identically', () => {
    const history = toHistory(twicePerEvent, hass, buildConfig({ deduplicate: true }));
    expect(history.map(h => h.attributes[0].value)).toEqual(['Alice', 'Bob', 'Alice']);
    // merged entry spans both raw entries
    expect(history[0].start).toEqual(new Date(twicePerEvent[0].last_changed));
    expect(history[0].end).toEqual(new Date(twicePerEvent[2].last_changed));
  });

  test('does not collapse entries with a different label', () => {
    const history = toHistory(
      [
        nukiEntry('1', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'A' }, 30),
        nukiEntry(
          '2',
          { action: 'Unlock', trigger: 'code', completionStatus: 'invalidCode', authorizationName: 'A' },
          20,
        ),
      ],
      hass,
      buildConfig({ deduplicate: true }),
    );
    expect(history).toHaveLength(2);
  });

  test('applies after hidden_state filtering', () => {
    const history = toHistory(
      [
        nukiEntry('1', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'A' }, 30),
        nukiEntry('unavailable', {}, 25),
        nukiEntry('2', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'A' }, 20),
      ],
      hass,
      buildConfig({ deduplicate: true }),
    );
    expect(history).toHaveLength(1);
  });
});

describe('stateColorCss', () => {
  test('returns the override when given', () => {
    expect(stateColorCss(nukiEntry('on', {}, 0), '#ff0000')).toBe('#ff0000');
  });

  test('falls back to the state icon color without an entity', () => {
    expect(stateColorCss(undefined)).toBe('var(--state-icon-color)');
  });

  test('builds an active chain for active states', () => {
    const css = stateColorCss({ ...nukiEntry('on', {}, 0), entity_id: 'light.kitchen' });
    expect(css).toContain('--state-light-on-color');
    expect(css).toContain('--state-light-active-color');
    expect(css).toContain('--state-active-color');
  });

  test('keeps the neutral icon color for domains Home Assistant does not color', () => {
    expect(stateColorCss(nukiEntry('5', {}, 0))).toBe('var(--state-icon-color)');
  });

  test('uses the unavailable color for unavailable entities', () => {
    expect(stateColorCss({ ...nukiEntry('unavailable', {}, 0), entity_id: 'light.kitchen' })).toContain(
      '--state-unavailable-color',
    );
  });

  test('builds an inactive chain for inactive states and slugifies', () => {
    const css = stateColorCss({ ...nukiEntry('Not Home', {}, 0), entity_id: 'device_tracker.phone' });
    expect(css).toContain('--state-device_tracker-not_home-color');
    expect(css).toContain('--state-inactive-color');
    expect(css).not.toContain('--state-active-color');
  });
});

describe('state_map hide_attributes', () => {
  const entries = [
    nukiEntry(
      '1',
      {
        action: 'ElectricStrikeActuation',
        trigger: 'button',
        completionStatus: 'success',
        authorizationName: 'NukiHub',
      },
      30,
    ),
    nukiEntry('2', { action: 'Unlock', trigger: 'code', completionStatus: 'invalidCode', authorizationName: 'x' }, 20),
    nukiEntry('3', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Alice' }, 10),
  ];
  const stateMap = (hide: boolean | string[]): StateMap[] => [
    { ...keypadStateMap[1], hide_attributes: hide },
    { ...keypadStateMap[2], hide_attributes: hide },
    ...keypadStateMap.filter((_, i) => i !== 1 && i !== 2),
  ];

  test('true hides all attributes for matching entries only', () => {
    const history = toHistory(entries, hass, buildConfig({ state_map: toStateMapRegex(stateMap(true)) }));
    expect(history.map(h => h.attributes.length)).toEqual([0, 0, 1]);
    expect(history[2].attributes[0].value).toBe('Alice');
  });

  test('a list hides only the named attributes (by value or label)', () => {
    const history = toHistory(
      entries,
      hass,
      buildConfig({
        state_map: toStateMapRegex(stateMap(['authorizationName'])),
        attributes: [
          { value: 'authorizationName', label: 'Entry code name' },
          { value: 'trigger', label: 'Trigger' },
        ],
      }),
    );
    expect(history[0].attributes.map(a => a.name)).toEqual(['Trigger']);
    expect(history[2].attributes.map(a => a.name)).toEqual(['Entry code name', 'Trigger']);
    const byLabel = toHistory(
      entries,
      hass,
      buildConfig({ state_map: toStateMapRegex(stateMap(['Entry code name'])) }),
    );
    expect(byLabel[0].attributes).toHaveLength(0);
  });

  test('hidden attributes do not affect deduplication of the visible ones', () => {
    const history = toHistory(
      [
        nukiEntry('1', { action: 'ElectricStrikeActuation', completionStatus: 'success', authorizationName: 'a' }, 30),
        nukiEntry('2', { action: 'ElectricStrikeActuation', completionStatus: 'success', authorizationName: 'b' }, 29),
      ],
      hass,
      buildConfig({ state_map: toStateMapRegex(stateMap(true)), deduplicate: true }),
    );
    expect(history).toHaveLength(1);
  });
});

describe('state_map hidden', () => {
  const entries = [
    nukiEntry('1', { action: 'Unlock', trigger: 'code', completionStatus: 'invalidCode', authorizationName: '' }, 30),
    nukiEntry('2', { action: 'Unlock', trigger: 'code', completionStatus: 'success', authorizationName: 'Alice' }, 20),
    nukiEntry(
      '3',
      { action: 'Unlock', trigger: 'fingerprint', completionStatus: 'success', authorizationName: 'Bob' },
      10,
    ),
  ];
  const codeSuccess = (s: StateMap): boolean =>
    !!s.attributes?.some(a => a.name === 'trigger' && a.value === 'code') &&
    !!s.attributes?.some(a => a.name === 'completionStatus' && a.value === 'success');

  test('entries matching a hidden rule are left out, the others stay', () => {
    const stateMap = keypadStateMap.map(s => (codeSuccess(s) ? { ...s, hidden: true } : s));
    expect(stateMap.some(s => s.hidden)).toBe(true);
    const history = toHistory(entries, hass, buildConfig({ state_map: toStateMapRegex(stateMap) }));
    // a failed attempt with a code and an opening by fingerprint are still there
    expect(history.map(h => h.stateObj.attributes.completionStatus + '/' + h.stateObj.attributes.trigger)).toEqual([
      'invalidCode/code',
      'success/fingerprint',
    ]);
  });

  test('without hidden nothing changes', () => {
    const history = toHistory(entries, hass, buildConfig({ state_map: toStateMapRegex(keypadStateMap) }));
    expect(history).toHaveLength(3);
  });
});

describe('state_map fallback_for', () => {
  // the same clock as nukiEntry
  const at = (minutesAgo: number): string => new Date(Date.UTC(2024, 0, 1, 12, 0, 0) - minutesAgo * 60000).toISOString();
  const named = (id: string, entry: string, minutesAgo: number): HassEntity =>
    ({
      entity_id: 'sensor.door_last_entry',
      state: id,
      attributes: { entry },
      last_changed: at(minutesAgo),
      last_updated: at(minutesAgo),
      context: { id: '', user_id: null, parent_id: null },
    } as HassEntity);
  const lock = [
    nukiEntry('1', { trigger: 'code', completionStatus: 'success', authorizationName: 'booking_LR-1 (Keypad)' }, 600),
    nukiEntry('2', { trigger: 'code', completionStatus: 'success', authorizationName: 'booking_LR-2 (Keypad)' }, 30),
    nukiEntry('3', { trigger: 'code', completionStatus: 'invalidCode', authorizationName: '' }, 29),
    nukiEntry('4', { trigger: 'code', completionStatus: 'success', authorizationName: 'booking_LR-3 (Keypad)' }, 10),
  ];
  const stateMap = keypadStateMap.map(s =>
    s.attributes?.some(a => a.name === 'trigger' && a.value === 'code') &&
    s.attributes?.some(a => a.name === 'completionStatus' && a.value === 'success')
      ? {
          ...s,
          fallback_for: { entity: 'sensor.door_last_entry', match: { attribute: 'authorizationName', to: 'entry' } },
        }
      : s,
  );
  const lockHistory = (): History[] => toHistory(lock, hass, buildConfig({ state_map: toStateMapRegex(stateMap) }));
  const namedHistory = (entries: HassEntity[]): History[] =>
    toHistory(entries, hass, { ...buildConfig({ state_map: [] }), entity: 'sensor.door_last_entry' });
  const shown = (items: History[]): string[] =>
    items.map(h => h.stateObj.entity_id.split('.')[1] + ':' + (h.stateObj.attributes.entry ?? h.state));

  test('an event shows once: by name where the other entity has it, from the lock where it has not', () => {
    // the other entity knows the openings of LR-2 and LR-3, not the one of ten hours ago
    const all = dropCoveredFallbacks([
      ...lockHistory(),
      ...namedHistory([named('a', 'booking_LR-2', 30), named('b', 'booking_LR-3', 10)]),
    ]);
    expect(shown(all).sort()).toEqual(
      [
        'door_last_entry:booking_LR-2',
        'door_last_entry:booking_LR-3',
        'opener_log:1', // the old opening: the fallback
        'opener_log:3', // the wrong code: never a fallback
      ].sort(),
    );
  });

  test('an entry of the other entity about something else, or long ago, covers nothing', () => {
    const all = dropCoveredFallbacks([
      ...lockHistory(),
      ...namedHistory([named('a', 'booking_LR-9', 30), named('b', 'booking_LR-3', 200)]),
    ]);
    expect(all.filter(h => h.stateObj.entity_id !== 'sensor.door_last_entry')).toHaveLength(4);
  });
});
