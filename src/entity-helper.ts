import { HassEntity } from 'home-assistant-js-websocket/dist/types';
import { Attribute, AttributeConfig, ExtendedHomeAssistant, History, IconState, StateMapRegexp } from './types';
import { computeStateDisplay, stateIcon } from 'custom-card-helpers';
import { formatAttributeValue, formatEntityAttributeValue } from './formatter';
import { addSlashes } from './helpers';
import { EntityHistoryConfig } from './history';

export const findMatchingState = (states: StateMapRegexp[], entity: HassEntity): StateMapRegexp | undefined => {
  return states.find(
    s =>
      s.value?.test(entity.state) &&
      (s.attributes === undefined ||
        s.attributes.every(
          attribute =>
            attribute.name === undefined ||
            attribute.value === undefined ||
            attribute.value.test(entity.attributes[attribute?.name]),
        )),
  );
};

export const mapState = (hass: ExtendedHomeAssistant, entity: HassEntity, states: StateMapRegexp[]): string => {
  const s = findMatchingState(states, entity);
  if (s !== undefined && s.label) {
    return s.label;
  }

  if (hass) {
    if (hass.formatEntityState) {
      return hass.formatEntityState(entity);
    }
    return computeStateDisplay(hass.localize, entity, hass.locale!);
  }

  return entity.state;
};

export const mapIcon = (item: HassEntity, states: StateMapRegexp[]): IconState | null => {
  const s = findMatchingState(states, item);
  if (s === undefined || (s.icon === undefined && s.icon_color === undefined)) {
    return null;
  }

  const iconSvg = s !== undefined && s.icon ? s.icon : stateIcon(item);

  return { icon: iconSvg, color: s?.icon_color || undefined };
};

/**
 * Attributes to display for an entry, honouring the `hide_attributes` setting of
 * the matching state_map rule.
 */
export const visibleAttributeConfigs = (
  attributes: AttributeConfig[] | undefined,
  rule: StateMapRegexp | undefined,
): AttributeConfig[] => {
  if (!attributes) {
    return [];
  }
  const hide = rule?.hide_attributes;
  if (hide === true) {
    return [];
  }
  if (Array.isArray(hide)) {
    return attributes.filter(a => !hide.includes(a.value) && !(a.label !== undefined && hide.includes(a.label)));
  }
  return attributes;
};

export const extractAttributes = (
  item: HassEntity,
  config: EntityHistoryConfig,
  hass: ExtendedHomeAssistant,
): Array<Attribute> => {
  if (config?.attributes == null) {
    return [];
  }

  return config?.attributes.reduce((p: Array<Attribute>, c: AttributeConfig): Array<Attribute> => {
    if (item.attributes.hasOwnProperty(c.value)) {
      const attributeValue = item.attributes[c.value];
      if (attributeValue === null || (typeof attributeValue === 'string' && attributeValue.trim() === '')) {
        return p;
      }
      if (typeof attributeValue === 'object' && !Array.isArray(attributeValue)) {
        const keys = Object.keys(attributeValue);
        keys.forEach(key => {
          p.push({
            name: key,
            value: formatAttributeValue(hass, attributeValue[key], undefined, config.date_format),
          });
        });
      } else if (Array.isArray(attributeValue)) {
        p.push({
          name: c.label ? c.label : c.value,
          value: formatAttributeValue(hass, attributeValue.join(','), undefined, config.date_format),
        });
      } else {
        const attributeName = hass.formatEntityAttributeName ? hass.formatEntityAttributeName(item, c.value) : c.value;
        p.push({
          name: c.label ? c.label : attributeName,
          value: formatEntityAttributeValue(
            hass,
            item,
            c.value,
            attributeValue,
            c.type,
            config.date_format,
            c.link_label,
          ),
        });
      }
    }
    return p;
  }, []);
};

const mergeInto = (prev: History, val: History): void => {
  prev.end = val.end;
  prev.duration += val.duration;
};

/**
 * Merge an entry into the previous one when the raw state did not change
 * (or the new state is `unknown`). Entries whose mapped label differs are
 * kept apart even when the raw state is the same: a state_map rule matching
 * on attributes produced a different entry and it must stay visible.
 */
export const squashSameState = (array: Array<History>, val: History): Array<History> => {
  const prev = array[array.length - 1];
  if (!prev) {
    array.push(val);
    return array;
  }
  const sameState = prev.state === val.state && prev.label === val.label;
  const unknown = val.state === 'unknown';
  if (!sameState && !unknown) {
    array.push(val);
  } else {
    mergeInto(prev, val);
  }
  return array;
};

const attributeKey = (attribute: Attribute): string => {
  const raw = attribute.value as unknown;
  let value: string;
  if (raw === null || raw === undefined) {
    value = '';
  } else if (typeof raw === 'object') {
    // TemplateResult (url / date attributes): compare its interpolated values
    value = JSON.stringify((raw as { values?: unknown[] }).values ?? raw);
  } else {
    value = String(raw);
  }
  return `${attribute.name}=${value}`;
};

/**
 * Key describing what the user actually sees for an entry: label, icon and the
 * displayed attributes. Two consecutive entries with the same key are duplicates.
 */
export const displayKey = (entry: History): string =>
  [entry.label, entry.icon?.icon ?? '', entry.icon?.color ?? '', ...(entry.attributes ?? []).map(attributeKey)].join(
    '\u0000',
  );

/**
 * Reducer collapsing consecutive entries that render identically (same label,
 * icon and attributes) into one entry spanning both.
 */
export const deduplicateEntries = (array: Array<History>, val: History): Array<History> => {
  const prev = array[array.length - 1];
  if (prev && displayKey(prev) === displayKey(val)) {
    mergeInto(prev, val);
  } else {
    array.push(val);
  }
  return array;
};

// States that Home Assistant considers "inactive" for icon coloring purposes.
const INACTIVE_STATES = new Set([
  'off',
  'closed',
  'locked',
  'not_home',
  'unavailable',
  'unknown',
  'idle',
  'standby',
  'disarmed',
  'docked',
  'clear',
  'none',
  'dry',
]);

// Domains for which Home Assistant colors the icon by state (STATE_COLORED_DOMAIN in the frontend).
const STATE_COLORED_DOMAINS = new Set([
  'alarm_control_panel',
  'alert',
  'automation',
  'binary_sensor',
  'calendar',
  'camera',
  'climate',
  'cover',
  'device_tracker',
  'fan',
  'group',
  'humidifier',
  'input_boolean',
  'lawn_mower',
  'light',
  'lock',
  'media_player',
  'person',
  'plant',
  'remote',
  'schedule',
  'script',
  'siren',
  'sun',
  'switch',
  'timer',
  'update',
  'vacuum',
  'valve',
  'water_heater',
]);

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

/**
 * Approximation of Home Assistant's stateColorCss: builds a CSS variable chain
 * that resolves to the theme color for the entity's domain and state. Used to
 * tint the round icon badge so it follows the active theme.
 */
export const stateColorCss = (stateObj: HassEntity | undefined, override?: string): string => {
  if (override) {
    return override;
  }
  if (!stateObj) {
    return 'var(--state-icon-color)';
  }
  const domain = slugify(stateObj.entity_id.split('.')[0]);
  const state = slugify(stateObj.state);
  if (state === 'unavailable') {
    return 'var(--state-unavailable-color, var(--state-icon-color))';
  }
  if (!STATE_COLORED_DOMAINS.has(domain)) {
    // e.g. sensors: Home Assistant keeps the neutral icon color
    return 'var(--state-icon-color)';
  }
  const active = !INACTIVE_STATES.has(state);
  const activity = active ? 'active' : 'inactive';
  const fallback = active ? 'var(--state-active-color, var(--state-icon-color))' : 'var(--state-icon-color)';
  return `var(--state-${domain}-${state}-color, var(--state-${domain}-${activity}-color, var(--state-${activity}-color, ${fallback})))`;
};

export const filterIfDurationIsLessThanMinimal = (config: EntityHistoryConfig, entry: History): boolean => {
  if (!config.minimal_duration) {
    return true;
  }
  return entry.duration >= config.minimal_duration * 1000;
};

export const filterEntry = (config: EntityHistoryConfig, entry: History): boolean => {
  // A state_map rule can hide what it matches. Unlike hidden_state it matches on several
  // attributes at once, and the first matching rule decides, as for label and icon.
  if (findMatchingState(config.state_map || [], entry.stateObj)?.hidden) {
    return false;
  }
  if (config.hidden_state_regexp.length === 0) {
    return true;
  }
  return !config.hidden_state_regexp.some(regexp => {
    if (!!regexp.attribute && !Object.keys(entry.stateObj.attributes).some(a => a === regexp.attribute?.name)) {
      return regexp.attribute.hideIfMissing;
    }

    if (!!regexp.state && !!regexp.attribute) {
      return (
        regexp.state.test(addSlashes(entry.state)) &&
        regexp.attribute.value.test(addSlashes(entry.stateObj.attributes[regexp.attribute.name]))
      );
    }

    if (!!regexp.attribute) {
      return regexp.attribute.value.test(addSlashes(entry.stateObj.attributes[regexp.attribute.name]));
    }

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return regexp.state!.test(addSlashes(entry.state));
  });
};
