import { Component, ChangeDetectionStrategy, input } from '@angular/core';

@Component({
  selector: 'app-icon',
  template: '<i [class]="iconClass()">{{ iconText() }}</i>',
  styleUrls: ['./icon.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  host: {
    'class': 'app-icon',
    // Decorative: the ligature text ("delete", "chevron_left") must not be read out; label the button instead
    'aria-hidden': 'true'
  }
})
export class IconComponent {
  icon = input.required<string>();

  iconClass() {
    return 'material-symbols-outlined';
  }

  iconText() {
    return materialIconFor(this.icon());
  }
}

/**
 * A Font Awesome name of the old juicebox (fa-…) as its Material icon, any other name as it is. An fa- name without a
 * Material icon becomes `fallback` where one is given, else the name without "fa-" (the sidebar falls back to `circle`).
 */
export function materialIconFor(name: string, fallback?: string): string {
  if (!name.startsWith('fa-')) return name;
  return FA_TO_MATERIAL[name] ?? fallback ?? name.slice(3).replace(/-/g, '_');
}

/** FontAwesome → Material Icons ligature map for legacy `fa-*` icon names. */
const FA_TO_MATERIAL: Record<string, string> = {
  // The sidebar icons of the commerce, assets, dashboard and articles modules, as the sidebar maps them
  'fa-cash-register': 'point_of_sale',
  'fa-university': 'account_balance',
  'fa-tachometer-alt': 'dashboard',
  'fa-tags': 'sell',
  'fa-plus-circle': 'add_circle',
  'fa-plus': 'add',
  'fa-calendar': 'calendar_today',
  'fa-users': 'people',
  'fa-user': 'person',
  'fa-graduation-cap': 'school',
  'fa-school': 'school',
  'fa-address-book': 'contacts',
  'fa-location-dot': 'location_on',
  'fa-map-location-dot': 'location_on',
  'fa-map-marker': 'location_on',
  'fa-map-marker-alt': 'location_on',
  'fa-map': 'map',
  'fa-edit': 'edit',
  'fa-trash': 'delete',
  'fa-download': 'download',
  'fa-upload': 'upload',
  'fa-save': 'save',
  'fa-search': 'search',
  'fa-check': 'check',
  'fa-times': 'close',
  'fa-arrow-left': 'arrow_back',
  'fa-arrow-right': 'arrow_forward',
  'fa-chevron-left': 'chevron_left',
  'fa-chevron-right': 'chevron_right',
  // The sidebar's other names (it had its own copy of this map before)
  'fa-home': 'home',
  'fa-dashboard': 'dashboard',
  'fa-settings': 'settings',
  'fa-cog': 'settings',
  'fa-chart-bar': 'bar_chart',
  'fa-analytics': 'analytics',
  'fa-file': 'description',
  'fa-folder': 'folder',
  'fa-envelope': 'email',
  'fa-paper-plane': 'send',
  'fa-mail': 'email',
  'fa-phone': 'phone',
  'fa-clock': 'schedule',
  'fa-star': 'star',
  'fa-heart': 'favorite',
  'fa-bookmark': 'bookmark',
  'fa-tag': 'label',
  'fa-shopping-basket': 'shopping_basket',
  'fa-shopping-cart': 'shopping_cart',
  'fa-credit-card': 'credit_card',
  'fa-money': 'attach_money',
  'fa-bell': 'notifications',
  'fa-globe': 'public',
  'fa-lock': 'lock',
  'fa-unlock': 'lock_open',
  'fa-key': 'vpn_key',
  'fa-shield': 'security',
  'fa-warning': 'warning',
  'fa-info': 'info',
  'fa-question': 'help',
  'fa-arrow-up': 'arrow_upward',
  'fa-arrow-down': 'arrow_downward',
  'fa-chevron-up': 'expand_less',
  'fa-chevron-down': 'expand_more',
  'fa-menu': 'menu',
  'fa-bars': 'menu',
  'fa-list': 'list',
  'fa-grid': 'grid_view',
  'fa-th': 'apps',
  'fa-database': 'storage',
  'fa-server': 'dns',
  'fa-cloud': 'cloud',
  'fa-wifi': 'wifi',
  'fa-signal': 'signal_cellular_4_bar',
  'fa-battery': 'battery_full',
  'fa-power-off': 'power_settings_new',
  'fa-refresh': 'refresh',
  'fa-sync': 'sync',
  'fa-share': 'share',
  'fa-copy': 'content_copy',
  'fa-paste': 'content_paste',
  'fa-cut': 'content_cut',
  'fa-print': 'print',
  'fa-undo': 'undo',
  'fa-redo': 'redo',
  'fa-play': 'play_arrow',
  'fa-pause': 'pause',
  'fa-stop': 'stop',
  'fa-volume-up': 'volume_up',
  'fa-volume-down': 'volume_down',
  'fa-volume-off': 'volume_off',
  'fa-image': 'image',
  'fa-video': 'videocam',
  'fa-camera': 'camera_alt',
  'fa-microphone': 'mic',
  'fa-headphones': 'headset',
  'fa-gamepad': 'sports_esports',
  'fa-puzzle-piece': 'extension',
  'fa-wrench': 'build',
  'fa-tools': 'build',
  'fa-hammer': 'construction',
  'fa-paint-brush': 'brush',
  'fa-palette': 'palette',
  'fa-code': 'code',
  'fa-terminal': 'terminal',
  'fa-bug': 'bug_report',
  'fa-rocket': 'rocket_launch',
  'fa-table': 'file_download',
  'fa-map-pin': 'location_on',
  'fa-location': 'location_on',
  'fa-th-list': 'view_list',
};
