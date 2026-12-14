import { HassEntity } from 'home-assistant-js-websocket/dist/types';
import { History, ExtendedHomeAssistant, AttributeConfig, HiddenRegExp, StateMapRegexp } from './types';

import {
  deduplicateEntries,
  extractAttributes,
  filterEntry,
  findMatchingState,
  visibleAttributeConfigs,
  filterIfDurationIsLessThanMinimal,
  mapIcon,
  mapState,
  squashSameState,
} from './entity-helper';

export interface EntityHistoryConfig {
  attributes?: AttributeConfig[];
  date_format?: string | 'relative';
  entity: string;
  entity_name?: string;
  hidden_state_regexp: Array<HiddenRegExp>;
  minimal_duration?: number;
  state_map?: StateMapRegexp[];
  show_history: boolean;
  deduplicate?: boolean;
  significant_changes_only?: boolean;
}

export const toHistory = (
  entityHistory: HassEntity[],
  hass: ExtendedHomeAssistant,
  config: EntityHistoryConfig,
): History[] => {
  const history = entityHistory //empty if no history
    .map(h => {
      const stateMap = config.state_map || [];
      const rule = findMatchingState(stateMap, h);
      return {
        type: 'history',
        stateObj: h,
        entity_name: config.entity_name || h.attributes.friendly_name || config.entity,
        state: h.state,
        label: mapState(hass, h, stateMap),
        start: new Date(h.last_changed),
        attributes: extractAttributes(
          h,
          { ...config, attributes: visibleAttributeConfigs(config.attributes, rule) },
          hass,
        ),
        icon: mapIcon(h, stateMap),
        fallback: rule?.fallback_for,
      };
    })
    .map((x, i, arr) => {
      if (i < arr.length - 1) {
        return {
          ...x,
          end: arr[i + 1].start,
        };
      }
      return { ...x, end: new Date() };
    })
    .map(
      x =>
        ({
          ...x,
          duration: x.end.valueOf() - x.start.valueOf(),
        } as History),
    )
    .filter(entry => filterIfDurationIsLessThanMinimal(config, entry))
    //squash same state or unknown with previous state
    .reduce(squashSameState, [])
    .filter(entry => filterEntry(config, entry));

  return config.deduplicate ? history.reduce(deduplicateEntries, []) : history;
};

export const getHistory = (
  hass: ExtendedHomeAssistant,
  config: EntityHistoryConfig,
  startDate: Date,
): Promise<History[]> => {
  if (!config.show_history) {
    return Promise.resolve([]);
  }

  const uri =
    'history/period/' +
    startDate.toISOString() +
    '?filter_entity_id=' +
    config.entity +
    '&end_time=' +
    new Date().toISOString() +
    (config.significant_changes_only === false ? '&significant_changes_only=0' : '');

  return hass
    .callApi<Array<HassEntity[]>>('GET', uri)
    .then(hassEntityHistory => toHistory(hassEntityHistory[0] || [], hass, config));
};

/**
 * Leave out the fallback entries (state_map `fallback_for`) that the entity they stand in
 * for covers: an entry of that entity close enough in time and, where `match` is given,
 * about the same thing. Works on the entries of all entities of a card together.
 */
export const dropCoveredFallbacks = <T extends { type: string }>(items: T[]): T[] => {
  const isHistory = (i: { type: string }): i is History => i.type === 'history';
  const histories: History[] = items.filter(isHistory);
  return items.filter(item => {
    if (!isHistory(item) || !item.fallback?.entity) {
      return true;
    }
    const entry: History = item;
    const fb = item.fallback;
    const within = (fb.within ?? 300) * 1000;
    return !histories.some(other => {
      if (other === entry || other.stateObj.entity_id !== fb.entity) {
        return false;
      }
      if (Math.abs(other.start.valueOf() - entry.start.valueOf()) > within) {
        return false;
      }
      if (!fb.match) {
        return true;
      }
      const theirs = String(other.stateObj.attributes[fb.match.to] ?? '');
      return theirs !== '' && String(entry.stateObj.attributes[fb.match.attribute] ?? '').startsWith(theirs);
    });
  });
};
