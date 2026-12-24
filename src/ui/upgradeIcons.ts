import type { UpgradeId } from '../game/types';

export interface UpgradeIconMeta {
  svg: string;
  color: string;
}

const wrap = (inner: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${inner}</svg>`;

export const UPGRADE_ICONS: Record<UpgradeId, UpgradeIconMeta> = {
  heavy_rifle: {
    color: '#ffd859',
    svg: wrap('<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'),
  },
  double_barrel: {
    color: '#ffaa44',
    svg: wrap('<rect x="5" y="4" width="5" height="14"/><rect x="14" y="4" width="5" height="14"/><path d="M4 18h16M7.5 4v-2M16.5 4v-2"/>'),
  },
  tripwires: {
    color: '#ff5252',
    svg: wrap('<path d="M4 19V9M20 19V9M4 13h16"/><circle cx="12" cy="13" r="2.2" fill="currentColor"/><path d="M9 10l-1.5-2M15 10l1.5-2"/>'),
  },
  aa_turret: {
    color: '#7dff9b',
    svg: wrap('<path d="M5 19h14M8 19l1-5h6l1 5"/><path d="M10 14l5-9M14 14l5-9"/><path d="M5 6l2-2M3 9h2"/>'),
  },
  jammer: {
    color: '#55e0ff',
    svg: wrap('<path d="M12 19v-7"/><circle cx="12" cy="10" r="2" fill="currentColor"/><path d="M8 6.5a5.5 5.5 0 0 1 8 0M5 4a9.5 9.5 0 0 1 14 0"/><path d="M9 19h6"/>'),
  },
  snowfall: {
    color: '#b8e8ff',
    svg: wrap('<path d="M12 3v18M3 12h18M5.5 5.5l13 13M18.5 5.5l-13 13"/>'),
  },
  cryo_cooling: {
    color: '#7be8ff',
    svg: wrap('<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/><polygon points="12,8 15,12 12,16 9,12"/>'),
  },
  fast_bolt: {
    color: '#7dff9b',
    svg: wrap('<path d="M13 3L5 14h6l-1 7 9-12h-6l1-6z" fill="currentColor" fill-opacity="0.25"/>'),
  },
  ap_rounds: {
    color: '#ffd859',
    svg: wrap('<path d="M12 3l4 6v10H8V9l4-6z"/><path d="M8 14h8M10 19v2M14 19v2"/>'),
  },
  explosive_ammo: {
    color: '#ff7840',
    svg: wrap('<polygon points="12,2 14.5,8.5 21,6.5 17,12 21,17.5 14.5,15.5 12,22 9.5,15.5 3,17.5 7,12 3,6.5 9.5,8.5"/>'),
  },
  floodlight: {
    color: '#fff2a6',
    svg: wrap('<rect x="4" y="8" width="6" height="8"/><path d="M10 9l10-4v14l-10-4M13 12h5"/>'),
  },
  bear_traps: {
    color: '#c8d6e0',
    svg: wrap('<circle cx="12" cy="12" r="7"/><path d="M7 9l2 3-2 3M17 9l-2 3 2 3M12 9v6"/>'),
  },
  black_ice: {
    color: '#9ad0ff',
    svg: wrap('<polygon points="12,3 20,9 17,20 7,20 4,9"/><path d="M12 3v9l8-3M12 12l-5 8"/>'),
  },
  cheap_surplus: {
    color: '#d8b47c',
    svg: wrap('<rect x="4" y="7" width="16" height="12"/><path d="M4 11h16M9 7V4h6v3"/>'),
  },
  ir_amplifier: {
    color: '#5dff8f',
    svg: wrap('<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>'),
  },
  steel_fence: {
    color: '#a8bac9',
    svg: wrap('<path d="M4 5v15M9 5v15M15 5v15M20 5v15M2 9h20M2 15h20"/>'),
  },
  flamer_nozzle: {
    color: '#ff6a2b',
    svg: wrap('<path d="M12 3c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-3 2-5 3-7 0 2 1.5 3 2 3-.5-3 0-5 1-7z" fill="currentColor" fill-opacity="0.28"/>'),
  },
  drum_mag: {
    color: '#9cd4ff',
    svg: wrap('<circle cx="12" cy="13" r="6.5"/><path d="M9 6.5V3h6v3.5"/><circle cx="12" cy="13" r="2"/>'),
  },
  coin_magnet: {
    color: '#ffd859',
    svg: wrap('<path d="M6 5v7a6 6 0 0 0 12 0V5"/><path d="M6 5h4v4H6zM14 5h4v4h-4z"/>'),
  },
  servo_overdrive: {
    color: '#ff9c5e',
    svg: wrap('<path d="M4 17l5-5-5-5M11 17l5-5-5-5M18 7v10"/>'),
  },
  shock_mesh: {
    color: '#4de4ff',
    svg: wrap('<path d="M3 7h18M3 12h18M3 17h18"/><path d="M13 4l-4 8h6l-4 8"/>'),
  },
  flare_pods: {
    color: '#ffdd66',
    svg: wrap('<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>'),
  },
  animal_bait: {
    color: '#e87a68',
    svg: wrap('<path d="M6 12c0-3.5 3-6 7-6 3 0 5 2 5 5s-2 7-6 7c-3 0-6-2.5-6-6z"/><circle cx="11" cy="11" r="1.5" fill="currentColor"/>'),
  },
  laser_sight: {
    color: '#ff3838',
    svg: wrap('<path d="M3 19L19 5"/><circle cx="19" cy="5" r="2.5" fill="currentColor"/><path d="M14 5h2M19 8v2"/>'),
  },
  thermal_purge: {
    color: '#ffaa55',
    svg: wrap('<path d="M7 18c-1.5-2-1.5-4 0-6s1.5-4 0-6M12 18c-1.5-2-1.5-4 0-6s1.5-4 0-6M17 18c-1.5-2-1.5-4 0-6s1.5-4 0-6"/>'),
  },
  welded_armor: {
    color: '#7dff9b',
    svg: wrap('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M9 12h6M12 9v6"/>'),
  },
  rusty_mag: {
    color: '#b89a7a',
    svg: wrap('<path d="M9 4h6l1 15-4 1-4-1 1-15z"/><path d="M9 9h6M9 14h6"/>'),
  },
  deicer: {
    color: '#7ed8ff',
    svg: wrap('<rect x="8" y="8" width="8" height="12"/><path d="M10 8V5h4v3M16 5l4-1M16 8l4 1"/>'),
  },
  shrapnel_turret: {
    color: '#ffd859',
    svg: wrap('<circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 4l1.5 3.5-3 0zM12 20l-1.5-3.5 3 0zM4 12l3.5-1.5v3zM20 12l-3.5 1.5v-3zM6 6l3 1.5-1.5 1.5zM18 18l-3-1.5 1.5-1.5z"/>'),
  },
  tesla_garland: {
    color: '#66f5ff',
    svg: wrap('<path d="M3 6c3 4 6 4 9 0s6 4 9 0"/><path d="M7 10l-1 3M12 10l-2 5h4l-2 5M17 10l1 3"/>'),
  },
};
