import type { BodyPart } from './bodyParts'

/** Photo coordinate space shared by the figure images and the overlay layer. */
export const FIGURE_W = 768
export const FIGURE_H = 1376

export interface Point {
  x: number
  y: number
}

/** Where each measurement sits on the photo (x, y in 768x1376 space). The person's right side is on the viewer's left. */
export const FIGURE_MARKERS: Record<'male' | 'female', Record<BodyPart, Point>> = {
  male: {
    neck: { x: 388, y: 355 },
    shoulders: { x: 245, y: 430 },
    chest: { x: 335, y: 482 },
    arm_R: { x: 232, y: 527 },
    arm_L: { x: 548, y: 525 },
    forearm_R: { x: 218, y: 645 },
    forearm_L: { x: 565, y: 650 },
    waist: { x: 320, y: 605 },
    belly: { x: 388, y: 620 },
    hip: { x: 310, y: 698 },
    thigh_R: { x: 322, y: 860 },
    thigh_L: { x: 455, y: 860 },
    calf_R: { x: 310, y: 1060 },
    calf_L: { x: 470, y: 1060 },
  },
  female: {
    neck: { x: 390, y: 352 },
    shoulders: { x: 265, y: 422 },
    chest: { x: 340, y: 495 },
    arm_R: { x: 252, y: 530 },
    arm_L: { x: 535, y: 525 },
    forearm_R: { x: 222, y: 650 },
    forearm_L: { x: 552, y: 650 },
    waist: { x: 315, y: 605 },
    belly: { x: 388, y: 632 },
    hip: { x: 310, y: 700 },
    thigh_R: { x: 322, y: 860 },
    thigh_L: { x: 455, y: 860 },
    calf_R: { x: 310, y: 1065 },
    calf_L: { x: 468, y: 1065 },
  },
}

/** Label chip placement: margin side and vertical centre (photo space). Same for both photos. */
export const FIGURE_LABELS: Record<BodyPart, { side: 'left' | 'right'; y: number }> = {
  neck: { side: 'left', y: 300 },
  shoulders: { side: 'left', y: 405 },
  arm_R: { side: 'left', y: 510 },
  forearm_R: { side: 'left', y: 640 },
  belly: { side: 'left', y: 750 },
  thigh_R: { side: 'left', y: 860 },
  calf_R: { side: 'left', y: 1060 },
  chest: { side: 'right', y: 400 },
  arm_L: { side: 'right', y: 505 },
  waist: { side: 'right', y: 610 },
  forearm_L: { side: 'right', y: 715 },
  hip: { side: 'right', y: 820 },
  thigh_L: { side: 'right', y: 930 },
  calf_L: { side: 'right', y: 1060 },
}

/** The back drawing shows the parts that can be seen from behind. Seen from behind, the person's left is on the viewer's left. */
export const BACK_PARTS: BodyPart[] = ['neck', 'shoulders', 'arm_L', 'arm_R', 'forearm_L', 'forearm_R', 'waist', 'hip', 'thigh_L', 'thigh_R', 'calf_L', 'calf_R']

/** Marker spots on the back drawing (768x1376 photo space). */
export const BACK_MARKERS: Partial<Record<BodyPart, Point>> = {
  neck: { x: 376, y: 252 },
  shoulders: { x: 492, y: 372 },
  arm_L: { x: 266, y: 500 },
  arm_R: { x: 502, y: 500 },
  forearm_L: { x: 232, y: 650 },
  forearm_R: { x: 535, y: 650 },
  waist: { x: 442, y: 620 },
  hip: { x: 440, y: 760 },
  thigh_L: { x: 322, y: 930 },
  thigh_R: { x: 440, y: 930 },
  calf_L: { x: 322, y: 1140 },
  calf_R: { x: 450, y: 1140 },
}

export const BACK_LABELS: Partial<Record<BodyPart, { side: 'left' | 'right'; y: number }>> = {
  neck: { side: 'left', y: 300 },
  arm_L: { side: 'left', y: 520 },
  forearm_L: { side: 'left', y: 660 },
  thigh_L: { side: 'left', y: 900 },
  calf_L: { side: 'left', y: 1060 },
  shoulders: { side: 'right', y: 410 },
  arm_R: { side: 'right', y: 520 },
  waist: { side: 'right', y: 620 },
  forearm_R: { side: 'right', y: 730 },
  hip: { side: 'right', y: 830 },
  thigh_R: { side: 'right', y: 930 },
  calf_R: { side: 'right', y: 1060 },
}
