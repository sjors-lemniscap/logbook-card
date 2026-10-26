import { CSSResultGroup, LitElement, TemplateResult, css, html } from 'lit';
import {
  CustomLogEvent,
  CustomEvent,
  ExtendedHomeAssistant,
  LogbookCardConfigBase,
  Attribute,
  History,
  HistoryOrCustomLogEvent,
} from './types';
import { property } from 'lit/decorators.js';
import { handleAction, ActionHandlerEvent, hasAction } from 'custom-card-helpers';
import { actionHandler } from './action-handler-directive';
import { styleMap, StyleInfo } from 'lit/directives/style-map.js';
import { isSameDay } from './date-helpers';
import { HassEntity, StateChangedEvent } from 'home-assistant-js-websocket/dist/types';
import { stateColorCss } from './entity-helper';

export interface LogbookGridOptions {
  columns?: number | 'full';
  rows?: number | 'auto';
  min_columns?: number;
  min_rows?: number;
  max_columns?: number;
  max_rows?: number;
}

export interface LogbookLayoutOptions {
  grid_columns?: number | 'full';
  grid_rows?: number | 'auto';
  grid_min_columns?: number;
  grid_min_rows?: number;
}

export const hasTitle = (title: unknown): title is string => typeof title === 'string' && title.trim() !== '';

// Approximate height (in grid rows of 50px) of a non-scrolling card entry.
const ROWS_PER_ITEM = 1.2;
// Number of entries that fit in the scroll area (max-height 345px).
const SCROLL_VISIBLE_ITEMS = 6;

export abstract class LogbookBaseCard extends LitElement {
  @property({ attribute: false }) public hass!: ExtendedHomeAssistant;

  protected mode: 'multiple' | 'single' = 'single';
  private stateChangedUnsubscribe?: () => Promise<void>;

  protected _handleAction(ev: ActionHandlerEvent): void {
    if (this.hass && ev.detail.action && !!ev.target && ev.target['entity']) {
      handleAction(this, this.hass, { entity: ev.target['entity'] }, ev.detail.action);
    }
  }

  connectedCallback(): void {
    super.connectedCallback();
    setTimeout(() => this.updateHistory(), 1);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.stateChangedUnsubscribe) {
      this.stateChangedUnsubscribe().catch(error => {
        console.error('Error unsubscribing from state_changed events:', error);
      });
      this.stateChangedUnsubscribe = undefined;
    }
  }

  protected subscribeToEntityStateChanges(entities: string[]): void {
    // Unsubscribe from any existing subscription first
    if (this.stateChangedUnsubscribe) {
      this.stateChangedUnsubscribe().catch(error => {
        console.error('Error unsubscribing from state_changed events:', error);
      });
      this.stateChangedUnsubscribe = undefined;
    }

    if (entities.length === 0 || !this.hass) {
      return;
    }

    const entitySet = new Set(entities);
    this.hass.connection
      .subscribeEvents<StateChangedEvent>(event => {
        if (entitySet.has(event.data.entity_id)) {
          this.updateHistory();
        }
      }, 'state_changed')
      .then(unsub => {
        this.stateChangedUnsubscribe = unsub;
      })
      .catch(error => {
        console.error('Failed to subscribe to state_changed events:', error);
      });
  }

  abstract updateHistory(): void;

  /** Base configuration of the card, if set. Used for sizing. */
  protected abstract getBaseConfig(): LogbookCardConfigBase | undefined;

  /** Items currently displayed. Used for sizing. */
  protected abstract getItems(): HistoryOrCustomLogEvent[];

  /**
   * Height hint for the masonry view, in units of ~50px.
   */
  public getCardSize(): number {
    const config = this.getBaseConfig();
    const header = hasTitle(config?.title) ? 1 : 0;
    const count = this.getItems().length;
    const visible = config?.scroll === false ? count : Math.min(count, SCROLL_VISIBLE_ITEMS);
    return header + Math.max(1, Math.ceil(visible * ROWS_PER_ITEM));
  }

  /**
   * Sizing for the sections view (Home Assistant 2024.11+): full width, auto height.
   */
  public getGridOptions(): LogbookGridOptions {
    return {
      columns: 'full',
      rows: 'auto',
      min_columns: 6,
      min_rows: 2,
    };
  }

  /**
   * Sizing for the sections view on Home Assistant 2024.6 - 2024.10.
   */
  public getLayoutOptions(): LogbookLayoutOptions {
    return {
      grid_columns: 'full',
      grid_rows: 'auto',
      grid_min_columns: 2,
      grid_min_rows: 2,
    };
  }

  renderHistory(items: HistoryOrCustomLogEvent[] | undefined, config: LogbookCardConfigBase): TemplateResult {
    if (!items || items?.length === 0) {
      return html`
        <p class="no-event">
          ${config.no_event}
        </p>
      `;
    }

    if (config.collapse && items.length > config.collapse) {
      const elemId = `expander${Math.random()
        .toString(10)
        .substring(2)}`;
      return html`
        ${this.renderHistoryItems(items.slice(0, config.collapse), undefined, config)}
        <input type="checkbox" class="expand" id="${elemId}" />
        <label for="${elemId}"><ha-icon icon="mdi:chevron-down"></ha-icon></label>
        <div>
          ${this.renderHistoryItems(items.slice(config.collapse), items[config.collapse], config)}
        </div>
      `;
    } else {
      return this.renderHistoryItems(items, undefined, config);
    }
  }

  protected renderHistoryItems(
    items: HistoryOrCustomLogEvent[],
    previousItem: HistoryOrCustomLogEvent | undefined,
    config: LogbookCardConfigBase,
  ): TemplateResult {
    return html`
      ${items?.map((item, index, array) => {
        const isLast = index + 1 === array.length;
        const shouldRenderDaySeparator = this.shouldRenderDaySeparator(items, previousItem, index);
        if (item.type === 'history') {
          return html`
            ${shouldRenderDaySeparator ? this.renderDaySeparator(item, config) : ``}
            ${this.renderHistoryItem(item, isLast, config)}
          `;
        }
        if (item.type === 'customEvent') {
          return html`
            ${shouldRenderDaySeparator ? this.renderDaySeparator(item, config) : ``}
            ${this.renderCustomEvent(item, isLast, config)}
          `;
        }
        return html`
          ${shouldRenderDaySeparator ? this.renderDaySeparator(item, config) : ``}
          ${this.renderCustomLogEvent(item, isLast, config)}
        `;
      })}
    `;
  }

  protected shouldRenderDaySeparator(
    items: HistoryOrCustomLogEvent[],
    previousItem: HistoryOrCustomLogEvent | undefined,
    index: number,
  ): boolean {
    const item = items[index];
    return (
      (previousItem === undefined && index === 0) ||
      (previousItem !== undefined && index === 0 && !isSameDay(item.start, previousItem.start)) ||
      (index > 0 && !isSameDay(item.start, items[index - 1].start))
    );
  }

  protected renderHistoryItem(item: History, isLast: boolean, config: LogbookCardConfigBase): TemplateResult {
    return html`
      <div class="item history">
        ${this.renderHistoryIcon(item, config)}
        <div class="item-content">
          ${this.mode === 'multiple' && config.show?.entity_name
            ? this.renderEntity(item.stateObj.entity_id, item.entity_name, config)
            : ''}
          ${config?.show?.state
            ? html`
                <span class="state">${item.label}</span>
              `
            : html``}
          ${config?.show?.duration
            ? html`
                <span class="duration">
                  <logbook-duration .hass="${this.hass}" .config="${config}" .duration="${item.duration}">
                  </logbook-duration>
                </span>
              `
            : html``}
          ${this.renderHistoryDate(item, config)}${item.attributes?.map(this.renderAttributes)}
        </div>
      </div>
      ${!isLast ? this.renderSeparator(config) : ``}
    `;
  }

  protected renderCustomLogEvent(
    customLogEvent: CustomLogEvent,
    isLast: boolean,
    config: LogbookCardConfigBase,
  ): TemplateResult {
    return html`
      <div class="item custom-log">
        ${this.renderCustomLogIcon(customLogEvent, config)}
        <div class="item-content">
          ${this.mode === 'multiple' && config.show?.entity_name
            ? this.renderEntity(customLogEvent.entity, customLogEvent.entity_name, config)
            : ''}
          <span class="custom-log__name">${customLogEvent.name}</span>
          <span class="custom-log__separator">-</span>
          <span class="custom-log__message">${customLogEvent.message}</span>
          <div class="date">
            <logbook-date .hass=${this.hass} .date=${customLogEvent.start} .config=${config}></logbook-date>
          </div>
        </div>
      </div>
      ${!isLast ? this.renderSeparator(config) : ``}
    `;
  }

  protected renderCustomEvent(
    customEvent: CustomEvent,
    isLast: boolean,
    config: LogbookCardConfigBase,
  ): TemplateResult {
    return html`
      <div class="item custom-event">
        ${this.renderCustomEventIcon(customEvent, config)}
        <div class="item-content">
          <span class="custom-event__name">${customEvent.name}</span>
          <span class="custom-event__separator">-</span>
          <span class="custom-event__message">${customEvent.message}</span>
          <div class="date">
            <logbook-date .hass=${this.hass} .date=${customEvent.start} .config=${config}></logbook-date>
          </div>
        </div>
      </div>
      ${!isLast ? this.renderSeparator(config) : ``}
    `;
  }

  protected renderCustomLogIcon(customLog: CustomLogEvent, config: LogbookCardConfigBase): TemplateResult | void {
    if (config?.show?.icon) {
      const state = this.hass.states[customLog.entity] as HassEntity | undefined;
      return this.renderIcon(state, customLog.icon, customLog.icon_color);
    }
  }

  protected renderCustomEventIcon(customEvent: CustomEvent, config: LogbookCardConfigBase): TemplateResult | void {
    if (config?.show?.icon) {
      // For custom events, we don't have a specific entity, so use a dummy state
      // or just render the icon directly
      return this.renderIconOnly(customEvent.icon, customEvent.icon_color);
    }
  }

  protected renderHistoryIcon(item: History, config: LogbookCardConfigBase): TemplateResult | void {
    if (config?.show?.icon) {
      return this.renderIcon(item.stateObj, item.icon?.icon, item.icon?.color);
    }
  }

  private renderIcon(
    state: HassEntity | undefined,
    icon: string | undefined,
    color: string | undefined,
  ): TemplateResult {
    if (!state) {
      return this.renderIconOnly(icon, color);
    }
    const badgeStyle: StyleInfo = { '--logbook-icon-color': stateColorCss(state, color) };
    return html`
      <div class="item-icon" style=${styleMap(badgeStyle)}>
        <state-badge .hass=${this.hass} .stateObj=${state} .overrideIcon=${icon} .color=${color} .stateColor=${true}>
        </state-badge>
      </div>
    `;
  }

  private renderIconOnly(icon: string | undefined, color: string | undefined): TemplateResult {
    const badgeStyle: StyleInfo = { '--logbook-icon-color': stateColorCss(undefined, color) };
    return html`
      <div class="item-icon" style=${styleMap(badgeStyle)}>
        <ha-icon .icon=${icon || 'mdi:information'}></ha-icon>
      </div>
    `;
  }

  protected renderDaySeparator(
    item: CustomLogEvent | CustomEvent | History,
    config: LogbookCardConfigBase,
  ): TemplateResult {
    if (!config.group_by_day) {
      return html``;
    }
    return html`
      <div class="date-separator">
        ${new Intl.DateTimeFormat(this.hass.locale?.language ?? 'en', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }).format(item.start)}
      </div>
    `;
  }

  protected renderSeparator(config: LogbookCardConfigBase): TemplateResult | void {
    const style: StyleInfo = {
      border: '0',
      'border-top': `${config?.separator_style?.width}px ${config?.separator_style?.style} ${config?.separator_style?.color}`,
    };
    if (config?.show?.separator) {
      const inset = config?.show?.icon ? 'separator--inset' : '';
      return html`
        <hr class="separator ${inset}" style=${styleMap(style)} aria-hidden="true" />
      `;
    }
  }

  protected renderEntity(entity: string, name: string, config: LogbookCardConfigBase): TemplateResult {
    return html`
      <span
        class="entity"
        .entity=${entity}
        @action=${this._handleAction}
        .actionHandler=${actionHandler({
          hasHold: hasAction(config.hold_action),
          hasDoubleClick: hasAction(config.double_tap_action),
        })}
        >${name}</span
      >
    `;
  }

  protected renderAttributes(attribute: Attribute): TemplateResult {
    return html`
      <div class="attribute">
        <div class="key">${attribute.name}</div>
        <div class="value">${attribute.value}</div>
      </div>
    `;
  }

  renderHistoryDate(item: History, config: LogbookCardConfigBase): TemplateResult {
    if (config?.show?.start_date && config?.show?.end_date) {
      return html`
        <div class="date">
          <logbook-date .hass=${this.hass} .date=${item.start} .config=${config}></logbook-date> -
          <logbook-date .hass=${this.hass} .date=${item.end} .config=${config}></logbook-date>
        </div>
      `;
    }
    if (config?.show?.end_date) {
      return html`
        <div class="date">
          <logbook-date .hass=${this.hass} .date=${item.end} .config=${config}></logbook-date>
        </div>
      `;
    }
    if (config?.show?.start_date) {
      return html`
        <div class="date">
          <logbook-date .hass=${this.hass} .date=${item.start} .config=${config}></logbook-date>
        </div>
      `;
    }
    return html``;
  }

  static get styles(): CSSResultGroup {
    return css`
      :host {
        --logbook-icon-size: 40px;
        --logbook-icon-badge-opacity: 20%;
      }
      ha-card {
        overflow: clip;
        font-family: var(--ha-font-family-body, var(--primary-font-family, inherit));
      }
      .copy {
        user-select: text;
      }
      .card-content {
        box-sizing: border-box;
      }
      .card-content-scroll {
        max-height: 345px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-gutter: stable;
        /* keep the scrollbar off the entries */
        padding-inline-end: 4px;
      }
      /* the card padding already provides the outer spacing */
      .scroll-area .item:first-child {
        padding-top: 0;
      }
      .scroll-area .item:last-child {
        padding-bottom: 0;
      }
      .scroll-area > .date-separator:first-child {
        padding-top: 0;
      }
      .scroll-area > .no-event:only-child {
        padding: 0;
      }
      .no-event {
        margin: 0;
        padding: 8px 0;
        color: var(--secondary-text-color);
        font-size: var(--ha-font-size-m, 14px);
      }
      .item {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 8px 0;
        line-height: var(--ha-line-height-normal, 1.5);
        color: var(--primary-text-color);
      }
      .item-content {
        flex: 1;
        min-width: 0;
        font-size: var(--ha-font-size-m, 14px);
      }
      .item-icon {
        flex: 0 0 auto;
        width: var(--logbook-icon-size);
        height: var(--logbook-icon-size);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--logbook-icon-color, var(--state-icon-color));
        background-color: color-mix(
          in srgb,
          var(--logbook-icon-color, var(--state-icon-color)) var(--logbook-icon-badge-opacity),
          transparent
        );
        transition: background-color 180ms ease-in-out;
      }
      .item-icon ha-icon,
      .item-icon state-badge {
        --mdc-icon-size: 22px;
      }
      .item-icon state-badge {
        /* state-badge lays its icon out as inline text; flex centering overrides that */
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: var(--logbook-icon-size);
        height: var(--logbook-icon-size);
        line-height: 0;
        margin: 0;
        color: var(--logbook-icon-color, var(--state-icon-color));
      }
      .item-icon ha-icon {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .entity {
        display: block;
        color: var(--primary-color);
        font-size: var(--ha-font-size-s, 12px);
        font-weight: var(--ha-font-weight-medium, 500);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        cursor: pointer;
      }
      .state {
        white-space: pre-wrap;
        font-weight: var(--ha-font-weight-medium, 500);
      }
      .duration {
        float: right;
        margin-inline-start: 8px;
        font-size: var(--ha-font-size-s, 12px);
        color: var(--secondary-text-color);
        font-variant-numeric: tabular-nums;
      }
      .date,
      .attribute {
        font-size: var(--ha-font-size-s, 12px);
        line-height: var(--ha-line-height-condensed, 1.4);
        color: var(--secondary-text-color);
      }
      .date {
        margin-top: 2px;
      }
      .attribute {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin-top: 2px;
      }
      .attribute .key {
        flex: 0 1 auto;
      }
      .attribute .value {
        flex: 1 1 auto;
        text-align: end;
        word-break: break-word;
      }
      .custom-log__name,
      .custom-event__name {
        font-weight: var(--ha-font-weight-medium, 500);
      }
      .custom-log__separator,
      .custom-event__separator {
        color: var(--secondary-text-color);
        margin-inline: 4px;
      }
      .separator {
        margin: 0;
        border: 0;
        border-top: 1px solid var(--divider-color);
        opacity: 0.7;
      }
      .separator--inset {
        margin-inline-start: calc(var(--logbook-icon-size) + 12px);
      }
      .expand {
        display: none;
      }
      .expand + label {
        display: flex;
        justify-content: center;
        align-items: center;
        width: 32px;
        height: 32px;
        margin: 4px auto 0;
        border-radius: 50%;
        cursor: pointer;
        color: var(--secondary-text-color);
        transition: background-color 180ms ease-in-out, color 180ms ease-in-out;
      }
      .expand + label:hover {
        background-color: color-mix(in srgb, var(--primary-text-color) 8%, transparent);
        color: var(--primary-text-color);
      }
      .expand + label > ha-icon {
        --mdc-icon-size: 24px;
        transition: transform 250ms ease-in-out;
      }
      .expand:checked + label > ha-icon {
        transform: rotate(180deg);
      }
      .expand + label + div {
        display: none;
        overflow: hidden;
      }
      .expand:checked + label + div {
        display: block;
      }
      .date-separator {
        display: block;
        padding: 12px 0 4px;
        font-size: var(--ha-font-size-s, 12px);
        font-weight: var(--ha-font-weight-medium, 500);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--secondary-text-color);
      }
      .item + .date-separator,
      .separator + .date-separator {
        margin-top: 4px;
        border-top: 1px solid var(--divider-color);
      }
    `;
  }
}
