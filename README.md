# Logbook card

[![hacs][hacs-badge]][hacs-url]
[![release][release-badge]][release-url]
![downloads][downloads-badge]

<a href="https://www.buymeacoffee.com/royto" target="_blank"><img src="https://www.buymeacoffee.com/assets/img/custom_images/white_img.png" alt="Buy Me A Coffee" style="height: auto !important;width: auto !important;" ></a>

2 customs [Lovelace](https://www.home-assistant.io/lovelace/) cards for displaying history of an entity or multiple entities for [Home Assistant](https://www.home-assistant.io/).

This is a fork of [royto/logbook-card](https://github.com/royto/logbook-card) (via [pantherale0/logbook-card](https://github.com/pantherale0/logbook-card)) with a refreshed look matching current Home Assistant cards, sections view support, a `deduplicate` option and documented `state_map` precedence. Element names (`logbook-card`, `multiple-logbook-card`) and all options are unchanged, so it is a drop-in replacement.

![logbook card example](images/screenshot.png)

**WARNING**: Since 1.0.0, the resource type of the card is `JavaScript Module` and not `JavaScript File` anymore. In case of loading error, check if the resource type is `JavaScript module`.

- [Installation](#installation)
  - [HACS](#hacs)
  - [Manual](#manual)
- [Using the card](#using-the-card)
  - [Options](#options)
    - [Logbook Card options](#logbook-card-options)
    - [Multiple entities Logbook Card options](#multiple-entities-logbook-card-options)
    - [Entity object](#entity-object)
    - [State map object](#state-map-object)
    - [Custom log map object](#custom-log-map-object)
    - [Available show options](#available-show-options)
    - [Attribute object](#attribute-object)
    - [Duration object](#duration-object)
    - [Duration labels object](#duration-labels-object)
      - [Until v1.4.1](#until-v141)
      - [FROM v1.5.0](#from-v150)
    - [Hidden config object](#hidden-config-object)
    - [Attribute hidden config object](#attribute-hidden-config-object)
    - [Separator style object](#separator-style-object)
    - [Action Options](#action-options)
- [Custom Styling](#custom-styling)
- [Usage in sections view](#usage-in-sections-view)
- [Example usage](#example-usage)
  - [Hidden states](#hidden-states)
  - [Multiple entities](#multiple-entities)
  - [Auto entities](#auto-entities)
  - [State label](#state-label)
  - [Attributes and custom date format](#attributes-and-custom-date-format)
  - [Duration labels](#duration-labels)
  - [Custom separator style](#custom-separator-style)
  - [Custom icons](#custom-icons)
  - [Example with collapsed view](#example-with-collapsed-view)
  - [Custom log](#custom-log)
  - [Custom Events](#custom-events)
  - [Authorization log with attribute based rules](#authorization-log-with-attribute-based-rules)

## Installation

### HACS

The upstream card is available in [HACS](https://hacs.xyz/) (Home Assistant Community Store).

To install this fork, add `https://github.com/sjors-lemniscap/logbook-card` as a custom repository in HACS (type **Dashboard**) and install **Logbook Card** from it.

### Manual

Download the logbook-card.js from the latest release and store it in your configuration/www folder.
Configure Lovelace to load the card:

```yaml
resources:
  - url: /local/logbook-card.js?v=1
    type: module
```

## Using the card

### Options

#### Logbook Card options

| Name              | Type                                                      | Required     | Since   | Deprecated | Default                  | Description                                                                                                                                  |
|-------------------|-----------------------------------------------------------|--------------|---------|------------|--------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| type              | string                                                    | **required** | v0.1    |            | `custom:logbook-card`    |                                                                                                                                              |
| entity            | string                                                    | **required** | v0.1    |            | An entity_id.            |                                                                                                                                              |
| title             | string                                                    | optional     | v0.1    |            | _friendly_name_ History  | Card title                                                                                                                                   |
| history           | integer                                                   | optional     | v0.1    | v2.4.0     | 5                        | Numbers of days of history of the logbook                                                                                                    |
| hours_to_show     | integer                                                   | optional     | v2.4.0  |            | 120                      | Numbers of hours of history of the logbook                                                                                                   |
| hidden_state      | string[] or [hidden config object](#hidden-config-object) | optional     | v1.6.0  |            | []                       | Hide logbook entry based on state and/or attribute. string value represent the state (wildcards are supported)                               |
| desc              | bool                                                      | optional     | v0.1    |            | True                     | is logbook ordered descending                                                                                                                |
| no_event          | string                                                    | optional     | v0.1    |            | No event on the period   | message displayed if no event to display                                                                                                     |
| max_items         | integer                                                   | optional     | v0.2    |            | -1                       | Number of items to display. Ignored if < 0                                                                                                   |
| state_map         | [state map object](#state-map-object)                     | optional     | v0.2    |            | []                       | List of entity states to convert                                                                                                             |
| custom_log_map    | [custom log map object](#custom-log-map-object)           | optional     | v2.1    |            | []                       | List of custom log to convert                                                                                                                |
| show              | list                                                      | optional     | v0.2    |            |                          | List of UI elements to display/hide, for available items see available [show options](#available-show-options).                              |
| attributes        | [attributes object](#attribute-object)                    | optional     | v0.4    |            | []                       | List of attributes to display.                                                                                                               |
| duration_labels   | [duration_labels object](#until-v141)                     | optional     | v0.5    | v1.5.0     |                          | labels for duration.                                                                                                                         |
| date_format       | string or `relative`                                      | optional     | v1.0    |            | default date time format | see [fecha formatting token](https://github.com/taylorhakes/fecha#formatting-tokens). Use `relative` to have relative time like `2 days ago` |
| separator_style   | [separator_style object](#separator-style-object)         | optional     | v1.0    |            |                          | see style for separator (if activated)                                                                                                       |
| collapse          | number                                                    | optional     | v1.2    |            |                          | Number of entities to show. Rest will be available in expandable section                                                                     |
| custom_logs       | boolean                                                   | optional     | v1.13.0 |            | false                    | display custom logs sent by `logbook.log` service                                                                                            |
| show_history      | boolean                                                   | optional     | v2.0    |            | true                     | Display entity logbook event                                                                                                                 |
| duration          | [duration object](#duration-object)                       | optional     | v1.5.0  |            |                          | duration configuration                                                                                                                       |
| scroll            | boolean                                                   | optional     | v1.9.0  |            | true                     | set a max height for card and use scrollbar                                                                                                  |
| tap_action        | [action object](#action-options)                          | optional     | v1.7.0  |            | action: more-info        | Action to take on tap                                                                                                                        |
| hold_action       | [action object](#action-options)                          | optional     | v1.7.0  |            | none                     | Action to take on hold                                                                                                                       |
| double_tap_action | [action object](#action-options)                          | optional     | v1.7.0  |            | none                     | Action to take on double tap                                                                                                                 |
| minimal_duration  | number (in seconds)                                       | optional     | v1.11.0 |            |                          | Filter entry if duration is less than `minimal_duration` (entry will be squash if previous and next entry has same state)                    |
| group_by_day      | boolean                                                   | optional     | v2.0.0  |            | false                    | Group entries by day using a day separator                                                                                                   |
| custom            | [custom event object](#custom-event-object)               | optional     | v2.6.0  |            | {}                       | Listen to Home Assistant events and render custom messages                                                                                   |
| deduplicate       | boolean                                                   | optional     | v2.6.0  |            | false                    | Show consecutive entries that render identically (same label, icon and attributes) only once                                                 |
| significant_changes_only | boolean                                            | optional     | v2.6.0  |            | true                     | Set to `false` to also fetch attribute-only updates from the history API (needed when the state value does not change between events)        |

#### Multiple entities Logbook Card options

the `custom:multiple-logbook-card` card has been introduce in v2.0.0.

| Name              | Type                                              | Required     | Since  | Deprecated | Default                        | Description                                                                                                                                  |
|-------------------|---------------------------------------------------|--------------|--------|------------|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| type              | string                                            | **required** | v2.0.0 |            | `custom:multiple-logbook-card` |                                                                                                                                              |
| entities          | [entity config object](#entity-object)            | **required** | v2.0.0 |            |                                | List of entities with its configuration.                                                                                                     |
| title             | string                                            | optional     | v2.0.0 |            |                                | Card title. Hidden if empty                                                                                                                  |
| history           | integer                                           | optional     | v2.0.0 | v2.4.0     | 5                              | Numbers of days of history of the logbook                                                                                                    |
| hours_to_show     | integer                                           | optional     | v2.4.0 |            | 120                            | Numbers of hours of history of the logbook                                                                                                   |
| desc              | bool                                              | optional     | v2.0.0 |            | True                           | is logbook ordered descending                                                                                                                |
| no_event          | string                                            | optional     | v2.0.0 |            | No event on the period         | message displayed if no event to display                                                                                                     |
| max_items         | integer                                           | optional     | v2.0.0 |            | -1                             | Number of items to display. Ignored if < 0                                                                                                   |
| show              | list                                              | optional     | v2.0.0 |            |                                | List of UI elements to display/hide, for available items see available [show options](#available-show-options).                              |
| duration_labels   | [duration_labels object](#until-v141)             | optional     | v2.0.0 |            |                                | labels for duration.                                                                                                                         |
| date_format       | string or `relative`                              | optional     | v2.0.0 |            | default date time format       | see [fecha formatting token](https://github.com/taylorhakes/fecha#formatting-tokens). Use `relative` to have relative time like `2 days ago` |
| separator_style   | [separator_style object](#separator-style-object) | optional     | v2.0.0 |            |                                | see style for separator (if activated)                                                                                                       |
| collapse          | number                                            | optional     | v2.0.0 |            |                                | Number of entities to show. Rest will be available in expandable section                                                                     |
| duration          | [duration object](#duration-object)               | optional     | v2.0.0 |            | duration configuration         |                                                                                                                                              |
| scroll            | boolean                                           | optional     | v2.0.0 |            | true                           | set a max height for card and use scrollbar                                                                                                  |
| tap_action        | [action object](#action-options)                  | optional     | v2.0.0 |            | action: more-info              | Action to take on tap                                                                                                                        |
| hold_action       | [action object](#action-options)                  | optional     | v2.0.0 |            | none                           | Action to take on hold                                                                                                                       |
| double_tap_action | [action object](#action-options)                  | optional     | v2.0.0 |            | none                           | Action to take on double tap                                                                                                                 |
| minimal_duration  | number (in seconds)                               | optional     | v2.0.0 |            |                                | Filter entry if duration is less than `minimal_duration` (entry will be squash if previous and next entry has same state)                    |
| group_by_day      | boolean                                           | optional     | v2.0.0 |            | false                          | Group entries by day using a day separator                                                                                                   |
| deduplicate       | boolean                                           | optional     | v2.6.0 |            | false                          | Show consecutive entries that render identically (same label, icon and attributes) only once                                                 |
| significant_changes_only | boolean                                    | optional     | v2.6.0 |            | true                           | Set to `false` to also fetch attribute-only updates from the history API (needed when the state value does not change between events)        |

#### Entity object

| Name              | Type                                                      | Required     | Since   | Deprecated | Default | Description                                                                                                              |
|-------------------|-----------------------------------------------------------|--------------|---------|------------|---------|--------------------------------------------------------------------------------------------------------------------------|
| entity            | string                                                    | **required** | v2.0    |            |         | Name of the entity                                                                                                       |
| label             | string                                                    | optional     | v2.1    |            |         | Entity label                                                                                                             |
| attributes        | [attributes object](#attribute-object)                    | optional     | v2.0    |            | []      | List of attributes to display.                                                                                           |
| hidden_state      | string[] or [hidden config object](#hidden-config-object) | optional     | v2.0    |            | []      | Hide logbook entry based on state and/or attribute. string value represent the state (wildcards are supported)           |
| custom_logs       | boolean                                                   | optional     | v2.0    |            | false   | Display custom logs sent by `logbook.log` service. Set `show_history` to  `false` if you only want custom logs displayed |
| show_history      | boolean                                                   | optional     | v2.0    |            | true    | Display entity logbook event                                                                                             |
| state_map         | [state map object](#state-map-object)                     | optional     | v2.0    |            | []      | List of entity states to convert                                                                                         |
| custom_log_map    | [custom log map object](#custom-log-map-object)           | optional     | v2.1    |            | []      | List of custom log to convert                                                                                            |

#### State map object

| Name                   |  Type                                                     |      Default       | Description                             | Since  |
| ---------------------- | :-------------------------------------------------------: | :----------------: | --------------------------------------- | ------ |
| value **_(required)_** | string                                                    |                    | Value to convert. wildcard is supported |        |
| label                  | string                                                    |   same as value    | String to show as label.                |        |
| icon                   | string                                                    | default state icon | Icon to show.                           |        |
| icon_color             | string                                                    |                    | icon color for this state.              | v1.6.0 |
| attributes             | [attribute state map object](#attribute-state-map-object) | []                 | Attributes to match to be converted     | v2.5.0 |
| hide_attributes        | boolean or string[]                                       | false              | `true` hides every displayed attribute for entries matching this rule; a list hides only the attributes named (by `value` or `label`) | v2.6.2 |
| hidden                 | boolean                                                   | false              | `true` leaves entries matching this rule out of the logbook. Unlike `hidden_state`, a rule can match several attributes at once | v2.6.4 |
| fallback_for           | [fallback object](#fallback-object)                       |                    | Multiple entity card only: show entries matching this rule only where another entity of the card has no entry for the same event | v2.6.5 |

Rules are evaluated in order and **the first matching rule wins**. A rule matches when its `value` matches the state **and** every entry in `attributes` matches the corresponding attribute. Put the most specific rules first and a catch-all (`value: '*'` without `attributes`) last. Because of this, one entity entry can hold all the rules for that entity; there is no need to duplicate the entity with different `hidden_state` / `state_map` combinations.

```yaml
state_map:
  - value: '*'
    attributes: [{ name: completionStatus, value: invalidCode }]
    label: Invalid code            # checked first
  - value: '*'
    attributes: [{ name: completionStatus, value: success }]
    label: Opened                  # checked second
  - value: '*'
    label: Other event             # catch-all, checked last
```

Consecutive history entries with the same state are merged into one entry (the duration is summed), unless the `state_map` gives them a different label: entries that render differently always stay separate.

#### Fallback object

Two entities can record the same event, one of them with more to tell: a lock's own log knows the keypad code that opened the door, another sensor knows the person behind it. With `fallback_for` on the rule of the poorer entry, each event shows once: from the other entity where it has an entry, from this one where it has not (the time before the other entity existed, or while its source was down).

| Name                    |  Type   | Default | Description |
| ----------------------- | :-----: | :-----: | ----------- |
| entity **_(required)_** | string  |         | the entity whose entries take precedence; it must be one of the card's `entities` |
| within                  | number  | 300     | how far apart, in seconds, the two entries of one event may be |
| match                   | object  |         | `attribute` (of this entry) and `to` (attribute of the other entity's entry): the two only count as the same event when this entry's value starts with the other's |

```yaml
state_map:
  - value: '*'
    attributes:
      - { name: trigger, value: code }
      - { name: completionStatus, value: success }
    label: Opened with keypad code
    fallback_for:
      entity: sensor.door_last_entry
      match: { attribute: authorizationName, to: entry }
```

#### Attribute state map object

| Name                   |  Type   | Default | Description                             | Since  |
| ---------------------- | :-----: | :-----: | --------------------------------------- | ------ |
| name **_(required)_**  | string  |         | attribute name.                         | v2.5.0 |
| value **_(required)_** | string  |         | attribute value. wildcard is supported  | v2.5.0 |

#### Custom log map object

| Name       |  Type   |      Default       | Description                                      | Since  |
| ---------- | :-----: | :----------------: | ------------------------------------------------ | ------ |
| name       | string  |                    | name of the custom log. wildcard is supported    | v2.1.0 |
| message    | string  |                    | message of the custom log. wildcard is supported | v2.1.0 |
| icon       | string  | default state icon | icon to use                                      | v2.1.0 |
| icon_color | string  |                    | icon color for this custom log                   | v2.1.0 |
| hidden     | boolean | false              | hide custom log                                  | v2.3.0 |

If you use wildcard, make sure to put the more specific custom log first.

#### Custom Event object

The `custom` configuration allows you to listen to Home Assistant events and render customized messages using Jinja2-like templates.

**Configuration Format:**

```yaml
custom:
  event_type:  # The event type to listen for (e.g., 'zigbee2mqtt/bridge/event')
    name: string        # Display name for the event source
    icon: string        # Icon to display (e.g., 'mdi:zigbee')
    state_template: >   # Template to transform event data into readable text
      # Jinja2-like template
```

**Supported Template Features:**

- Variable substitution: `{{ variable }}`
- Property access: `{{ trigger.payload_json.data.name }}`
- Conditionals: `{% if condition %}...{% elif condition %}...{% else %}...{% endif %}`
- Filters: `| default(value)`, `| capitalize`, `| upper`, `| lower`, `| tojson`
- Variable assignment: `{% set variable = value %}`

**Available Context:**

The template context follows Home Assistant's event trigger structure:

- `trigger.event`: The full Home Assistant event object
  - `event_type`: The type of event
  - `data`: Event-specific data
  - `origin`: Event origin (usually 'LOCAL')
  - `time_fired`: ISO timestamp when the event was fired
  - `context`: Event context with `id`, `user_id`, and `parent_id`
- `trigger.payload_json`: Shortcut to `trigger.event.data` (the event data payload)
- `trigger.platform`: Always 'event' for custom events
- `trigger.event_type`: The event type being listened to

**Example:**

```yaml
type: custom:logbook-card
entity: input_button.dummy_entity  # Required but not used for custom events
title: Event Log
desc: true
max_items: 20
custom:
  zigbee2mqtt/bridge/event:
    name: Zigbee2MQTT
    icon: mdi:zigbee
    state_template: >
      {% set data = trigger.payload_json.data | default({}) %}
      {% set type = trigger.payload_json.type %}
      {% if type == 'device_joined' %}
        📥 {{ data.friendly_name | default(data.ieee_address) }} joined the network
      {% elif type == 'device_interview' %}
        {% if data.status == 'started' %}
          🔄 Interview started for {{ data.friendly_name | default(data.ieee_address) }}
        {% elif data.status == 'successful' %}
          ✅ Interview successful for {{ data.friendly_name | default(data.ieee_address) }}
        {% else %}
          ⚠️ Interview {{ data.status }} for {{ data.friendly_name | default(data.ieee_address) }}
        {% endif %}
      {% elif type == 'device_leave' %}
        ❌ {{ data.friendly_name | default(data.ieee_address) }} left the network
      {% elif type == 'device_announce' %}
        📡 Device announce: {{ data.friendly_name | default(data.ieee_address) }}
      {% else %}
        {{ type | capitalize }}: {{ data | tojson }}
      {% endif %}
```

#### Available show options

All properties are optional.

| Name        | Default |     Options      | Description                                 |
| ----------- | :-----: | :--------------: | ------------------------------------------- |
| state       | `true`  | `true` / `false` | Display state                               |
| duration    | `true`  | `true` / `false` | Display duration                            |
| start_date  | `true`  | `true` / `false` | Display start date                          |
| end_date    | `true`  | `true` / `false` | Display end date                            |
| icon        | `true`  | `true` / `false` | Display icon                                |
| separator   | `false` | `true` / `false` | Display a thin divider between entries      |
| entity_name | `true`  | `true` / `false` | Display entity name (for multiple entities) |

#### Attribute object

| Name                   |  Type  |    Default    | Description                                                          |
| ---------------------- | :----: | :-----------: | -------------------------------------------------------------------- |
| value **_(required)_** | string |               | name of the attributes.                                              |
| label                  | string | same as value | String to show as label.                                             |
| type                   | string |               | Type of the value used for formatting. `date` or `url` are supported |
| link_label             | string |               | Link label to use when `type` is `url`.                              |

#### Duration object

| Name      |  Type        |        Default          | Description                                                                                                                                     |
| --------- | :----------: | :---------------------: | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| largest   | number       |          `1`            | Number representing the maximum number of units to display for the duration. Use `full` for no limitation                                       |
| labels    | [duration labels object](#from-v150) | | [Style](https://developer.mozilla.org/en-US/docs/Web/CSS/border-style) of the separator.                                                        |
| units     | string array |                         | Array of strings to define which units are used to display the duration (if needed). Allowed values: ['y', 'mo', 'w', 'd', 'h', 'm', 's', 'ms'] |
| delimiter | string       |                         | String to display between the previous unit and the next value.                                                                                 |

#### Duration labels object

##### Until v1.4.1

This configuration is _Deprecated since v.1.5.0_.

Allows to have custom labels for duration. Must contains `${value}` which will be replaced by the duration.

| Name    |  Type  |   Default   | Description        |
| ------- | :----: | :---------: | ------------------ |
| second  | string | `${value}s` | label for second.  |
| seconds | string | `${value}s` | label for seconds. |
| minute  | string | `${value}m` | label for minute.  |
| minutes | string | `${value}m` | label for minutes. |
| hour    | string | `${value}h` | label for hour.    |
| hours   | string | `${value}h` | label for hours.   |
| day     | string | `${value}d` | label for day.     |
| days    | string | `${value}d` | label for days.    |

##### FROM v1.5.0

Allows to have custom labels for duration.

| Name    |  Type  |   Default   | Description        |
| ------- | :----: | :---------: | ------------------ |
| second  | string | `s`         | label for second.  |
| minute  | string | `m`         | label for minute.  |
| hour    | string | `h`         | label for hour.    |
| day     | string | `d`         | label for day.     |
| week    | string | `w`         | label for week.    |
| month   | string | `m`         | label for month.   |

#### Hidden config object

Introduce in 1.10.0

| Name      |  Type                                                             |   Default   | Description        |
| -------   | :---------------------------------------------------------------: | :---------: | ------------------ |
| state     | string                                                            |             | state to hide.     |
| attribute | [Attribute hidden config object](#attribute-hidden-config-object) |             | attribute to match |

#### Attribute hidden config object

Introduce in 1.10.0

| Name                   |  Type    |   Default   | Description                                       |
| ---------------------- | :------: | :---------: | ------------------------------------------------- |
| name **_(required)_**  | string   |             | the name of the attribute                         |
| value **_(required)_** | string   |             | the value of the attribute. wildcard is supported |
| hideIfMissing          | boolean  | false       | hidden if attribute is not set.                   |

#### Separator style object

| Name  |  Type  |        Default         | Description                                                                              |
| ----- | :----: | :--------------------: | ---------------------------------------------------------------------------------------- |
| width | number |          `1`           | Width of the separator.                                                                  |
| style | string |        `solid`         | [Style](https://developer.mozilla.org/en-US/docs/Web/CSS/border-style) of the separator. |
| color | string | `var(--divider-color)` | Color of the separator.                                                                  |

#### Action Options

| Name            | Type   | Requirement  | Description                                                                                                                            | Default     |
| --------------- | ------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| action          | string | **Required** | Action to perform (more-info, toggle, call-service, navigate url, none)                                                                | `more-info` |
| navigation_path | string | **Optional** | Path to navigate to (e.g. /lovelace/0/) when action defined as navigate                                                                | `none`      |
| url             | string | **Optional** | URL to open on click when action is url. The URL will open in a new tab                                                                | `none`      |
| service         | string | **Optional** | Service to call (e.g. media_player.media_play_pause) when action defined as call-service                                               | `none`      |
| service_data    | object | **Optional** | Service data to include (e.g. entity_id: media_player.bedroom) when action defined as call-service                                     | `none`      |
| haptic          | string | **Optional** | Haptic feedback _success, warning, failure, light, medium, heavy, selection_ | `none`      |
| repeat          | number | **Optional** | How often to repeat the `hold_action` in milliseconds.                                                                                 | `none`       |

## Custom Styling

The card style can be customize using [lovelace card mod](https://github.com/thomasloven/lovelace-card-mod)  

After installation, you just have to add a  card_mod properties with your custom styles

Here an example to make state in bold.

```yaml
type: custom:logbook-card
entity: light.living_room
card_mod:
  prepend: true
  style: |
    .state {
      font-weight: bold;
    }
```

![card with custom style to put state in bold](images/custom_styles.png)

Here an example to put custom log name above message and style them.

```yaml
type: custom:logbook-card
entity: light.living_room
card_mod:
  style: |
    .custom-log .item-content {
      display: flex;
      flex-direction: column;
    }
    .custom-log .custom-log__separator {
        display: none;
    }
    .custom-log .item-content .custom-log__name {
        font-weight: bold;
    }
    .custom-log .item-content .custom-log__message {
       font-style: italic;
       text-indent: 0px;
    }
```

![custom log style](images/Custom_log_style.png)

Here is the list of style you can override:

| Class                  | Target                             |
|------------------------|------------------------------------|
| .scroll-area           | wrapper around all entries         |
| .card-content-scroll   | scroll area when `scroll` is true  |
| .item                  | container for an entry             |
| .history               | if entry is entity history         |
| .custom-log            | if entry is custom log             |
| .item-content          | container for                      |
| .item-icon             | item icon                          |
| .entity                | name of the entity when multiple   |
| .custom-log__name      | custom log name                    |
| .custom-log__separator | custom log separator               |
| .custom-log__message   | custom log message                 |
| .state                 | entity state                       |
| .duration              | duration                           |
| .date                  | date                               |
| .attribute             | attribute                          |
| .expand                | expander when collapsed item       |
| .separator             | entry separator (needs !important) |
| .separator--inset      | separator when icons are displayed |
| .date-separator        | date separator                     |
| .no-event              | message shown when there is no entry |

The following CSS variables can be overridden as well:

| Variable                        | Default | Description                                                     |
|---------------------------------|---------|-----------------------------------------------------------------|
| `--logbook-icon-size`           | `40px`  | Diameter of the round icon badge                                |
| `--logbook-icon-badge-opacity`  | `20%`   | Opacity of the tinted badge background                          |
| `--logbook-icon-color`          | theme   | Color of the icon and badge tint (defaults to the state color)  |

```yaml
type: custom:logbook-card
entity: light.living_room
card_mod:
  style: |
    :host {
      --logbook-icon-size: 32px;
      --logbook-icon-badge-opacity: 12%;
    }
```

## Usage in sections view

Both cards implement `getGridOptions()` (and `getLayoutOptions()` for Home Assistant 2024.6 - 2024.10): in a sections dashboard the card takes the full width of the section by default and its height follows the content (capped by `scroll`). You can resize it like any other card from the card editor layout tab.

## Usage in panel mode

The card can be used in panel mode. Use this custom style to have the card in full page

```yaml
type: custom:logbook-card
entity: light.living_room
card_mod:
  style: |
    ha-card,
    ha-card .card-content,
    ha-card .card-content-scroll {
      height: 100%;
      max-height: 100%;
    }
```

## Example usage

### Hidden states

```yaml
type: 'custom:logbook-card'
desc: true
entity: sun.sun
hidden_state:
  - above_horizon
title: Day history
```

### Multiple entities

```yaml
type: 'custom:multiple-logbook-card'
desc: true
entities: 
  - entity: sun.sun
    hidden_state:
      - above_horizon
  - entity: sensor.moon_phase
title: Sun And Moon
```

![logbook card with multiple entities](images/multiple_entities.png)

#### Auto entities
You can use [auto-entites](https://github.com/thomasloven/lovelace-auto-entities) if you want to automatically populate the card with entities matching certain criteria.

```yaml
type: custom:auto-entities
card:
  type: custom:multiple-logbook-card
  hours_to_show: 1
filter:
  include:
    - domain: light
```

### State label

```yaml
entity: binary_sensor.garage_opening_sensor
max_items: 10
state_map:
  - label: Open
    value: on
  - label: Closed
    value: off
title: 'Garage door history'
type: 'custom:logbook-card'
show:
  end_date: false
  start_date: true
```

![Custom labels](images/custom-labels.png)

### Attributes and custom date format

```yaml
type: 'custom:logbook-card'
desc: true
entity: sun.sun
title: Day history
attributes:
  - value: elevation
  - value: next_rising
    label: Next Rising
    type: date
date_format: DD/MM/YYYY HH:mm
```

![Attributes and custom date format](images/attributes.png)

### Duration labels

```yaml
type: 'custom:logbook-card'
desc: true
entity: binary_sensor.garage_opening_sensor
title: 'Garage'
duration:
  labels:
    second: 's'
    minute: 'm'
    hour: 'h'
    day: 'j'
    week: 'w'
    month: 'm'
```

### Custom separator style

```yaml
type: 'custom:logbook-card'
desc: true
entity: binary_sensor.garage_opening_sensor
title: 'Garage Door History'
show:
  separator: true
separator_style:
  color: black
  style: dashed
```

![Custom Separator](images/custom-separator.png)

### Custom icons

```yaml
entity: sensor.vacuum
hidden_state:
  - ''
state_map:
  - icon: 'mdi:stove'
    value: Kitchen
  - icon: 'mdi:hotel'
    value: Girls bedroom
  - icon: 'mdi:bed-double'
    value: Bedroom
  - icon: 'mdi:water-pump'
    value: Bathroom
  - icon: 'mdi:television'
    value: Living room
title: Vacuum History
type: 'custom:logbook-card'
```

![custom icon](images/custom-icon.png)

### Example with collapsed view

```yaml
entity: sensor.vacuum
hidden_state:
  - ''
collapse: 5
title: Vacuum History
type: 'custom:logbook-card'
```

![custom icon](images/collapse.png)

### Custom log

```yaml
entity: sensor.logger
type: custom:logbook-card
group_by_day: true
scroll: true
show_history: false
date_format: relative
custom_logs: true
custom_log_map:
  - name: Name test
    icon: 'mdi:lightbulb-cfl'
    icon_color: '#a772e9'
  - name: from automation
    icon: 'mdi:lightbulb-cfl-spiral'
    icon_color: '#e9a772'
```

![Custom log with custom icon](./images/custom_log_map.png)

### Custom Events

Listen to Home Assistant events and display customized messages:

```yaml
type: custom:logbook-card
entity: input_button.dummy_entity
title: Event Log
desc: true
max_items: 20
show_history: false
custom:
  zigbee2mqtt/bridge/event:
    name: Zigbee2MQTT
    icon: mdi:zigbee
    state_template: >
      {% set data = trigger.payload_json.data | default({}) %}
      {% set type = trigger.payload_json.type %}
      {% if type == 'device_joined' %}
        📥 {{ data.friendly_name | default(data.ieee_address) }} joined the network
      {% elif type == 'device_interview' %}
        {% if data.status == 'started' %}
          🔄 Interview started for {{ data.friendly_name | default(data.ieee_address) }}
        {% elif data.status == 'successful' %}
          ✅ Interview successful for {{ data.friendly_name | default(data.ieee_address) }}
        {% else %}
          ⚠️ Interview {{ data.status }} for {{ data.friendly_name | default(data.ieee_address) }}
        {% endif %}
      {% elif type == 'device_leave' %}
        ❌ {{ data.friendly_name | default(data.ieee_address) }} left the network
      {% elif type == 'device_announce' %}
        📡 Device announce: {{ data.friendly_name | default(data.ieee_address) }}
      {% else %}
        {{ type | capitalize }}: {{ data | tojson }}
      {% endif %}
  mqtt/custom_topic:
    name: Custom MQTT
    icon: mdi:message
    state_template: >
      {{ trigger.payload_json.message | default("Unknown event") }}
```

This example shows how to:
- Listen to multiple event types
- Use conditional logic to display different messages based on event data
- Apply filters like `default()` and `capitalize()`
- Access nested event data with `trigger.payload_json`

### Authorization log with attribute based rules

A sensor that reports every keypad / button event with the details in attributes (e.g. the Nuki Hub "rolling authorization log"). One entity entry holds all rules because the first matching `state_map` rule wins; `deduplicate` hides the second update the sensor publishes for each event.

```yaml
type: custom:multiple-logbook-card
title: Keypad history
deduplicate: true
entities:
  - entity: sensor.opener_u2_rolling_authorization_log
    hidden_state:
      - unavailable
    state_map:
      - value: '*'
        attributes: [{ name: action, value: ElectricStrikeActuation }]
        label: Opened manually through button
        icon: mdi:button-pointer
        hide_attributes: true          # no entry code for the button
      - value: '*'
        attributes: [{ name: completionStatus, value: notAuthorized }]
        label: Not authorized keypad code
        icon: mdi:alert-circle
      - value: '*'
        attributes: [{ name: completionStatus, value: invalidCode }]
        label: Invalid keypad code
        icon: mdi:alert-circle
        hide_attributes: true
      - value: '*'
        attributes: [{ name: completionStatus, value: invalidFingerprint }]
        label: Invalid keypad fingerprint
        icon: mdi:fingerprint-off
      - value: '*'
        attributes: [{ name: trigger, value: code }, { name: completionStatus, value: success }]
        label: Opened with keypad code
        icon: mdi:lock-smart
      - value: '*'
        attributes: [{ name: trigger, value: fingerprint }, { name: completionStatus, value: success }]
        label: Opened with keypad fingerprint
        icon: mdi:fingerprint
      - value: '*'
        label: Opened Keypad
        icon: mdi:lock-smart
    attributes:
      - value: authorizationName
        label: Entry code name
show:
  state: true
  duration: false
  start_date: true
  end_date: false
  icon: true
  separator: true
  entity_name: false
```

If events only change attributes while the sensor state stays the same, Home Assistant's history API does not return them by default. Add `significant_changes_only: false` to fetch those updates as well.

<!-- Badges -->

[hacs-url]: https://github.com/hacs/integration
[hacs-badge]: https://img.shields.io/badge/hacs-default-orange.svg?style=flat-square
[release-badge]: https://img.shields.io/github/v/release/sjors-lemniscap/logbook-card?style=flat-square
[downloads-badge]: https://img.shields.io/github/downloads/sjors-lemniscap/logbook-card/total?style=flat-square
[release-url]: https://github.com/sjors-lemniscap/logbook-card/releases
