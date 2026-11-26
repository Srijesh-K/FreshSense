import type { SamplePreset } from '../types/freshness';

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'sample-strawberry',
    label: 'Strawberries',
    subtitle: 'Ripe batch',
    imageUrl: '/src/assets/images/sample_fresh_strawberry_1795705247416.jpg',
  },
  {
    id: 'sample-banana',
    label: 'Bananas',
    subtitle: 'Freckled skin',
    imageUrl: '/src/assets/images/sample_moderate_banana_1795705247750.jpg',
  },
  {
    id: 'sample-apple',
    label: 'Red Apple',
    subtitle: 'Bruised lesions',
    imageUrl: '/src/assets/images/sample_spoiled_apple_1795705247163.jpg',
  },
  {
    id: 'sample-avocado',
    label: 'Hass Avocados',
    subtitle: 'Halved flesh',
    imageUrl: '/src/assets/images/sample_fresh_avocado_1795705248732.jpg',
  },
];
