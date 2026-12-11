/** Shared, owner-supplied transparent UI art. No profession or game-state data.
 * Scales compensate for transparent canvas padding without modifying source files. */
export const uiAssets={
 icons:{
  pay:{src:'/ui-kit/icons/pay-coins.webp',scale:1.55},
  work:{src:'/ui-kit/icons/work-hammer.webp',scale:1.55},
  distance:{src:'/ui-kit/icons/walking-distance.webp',scale:1.8},
  time:{src:'/ui-kit/icons/work-time.webp',scale:1.65},
  stamina:{src:'/ui-kit/icons/stamina-cost.webp',scale:1.6},
  location:{src:'/ui-kit/icons/location-pin.webp',scale:1.8},
  payPouch:{src:'/ui-kit/icons/pay-pouch.webp',scale:1.45}
 },
 frames:{
  dark:'/ui-kit/buttons/accept-frame-dark.webp',
  light:'/ui-kit/buttons/accept-frame-light.webp'
 }
} as const;
export type UiIconName=keyof typeof uiAssets.icons;

/** Shared activity action artwork; geometry is owned by the reading stylesheet. */
export const activityFrameArt=`url("${uiAssets.frames.dark}")`;
export const activitySecondaryFrameArt=`url("${uiAssets.frames.light}")`;
