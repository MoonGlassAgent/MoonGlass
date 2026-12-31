/** 桌宠台词池与动作台词时间轴（文案全部来自 i18n，保持中英文同步） */

import { PET_TRICK_DURATION_MS, type PetTrickId } from '@shared/pet'
import type { MessageKey } from '../i18n'

export const PETTED_LINES: readonly MessageKey[] = [
  'pet.lines.petted1',
  'pet.lines.petted2',
  'pet.lines.petted3',
  'pet.lines.petted4',
  'pet.lines.petted5'
]

const CHAT_LINES: readonly MessageKey[] = [
  'pet.chat.c1', 'pet.chat.c2', 'pet.chat.c3', 'pet.chat.c4', 'pet.chat.c5', 'pet.chat.c6',
  'pet.chat.c7', 'pet.chat.c8', 'pet.chat.c9', 'pet.chat.c10', 'pet.chat.c11', 'pet.chat.c12',
  'pet.chat.c13', 'pet.chat.c14', 'pet.chat.c15', 'pet.chat.c16', 'pet.chat.c17', 'pet.chat.c18',
  'pet.chat.c19', 'pet.chat.c20', 'pet.chat.c21', 'pet.chat.c22', 'pet.chat.c23', 'pet.chat.c24',
  'pet.chat.c25', 'pet.chat.c26', 'pet.chat.c27', 'pet.chat.c28', 'pet.chat.c29', 'pet.chat.c30',
  'pet.chat.c31', 'pet.chat.c32', 'pet.chat.c33', 'pet.chat.c34', 'pet.chat.c35', 'pet.chat.c36',
  'pet.chat.c37', 'pet.chat.c38', 'pet.chat.c39', 'pet.chat.c40', 'pet.chat.c41', 'pet.chat.c42',
  'pet.chat.c43', 'pet.chat.c44', 'pet.chat.c45', 'pet.chat.c46', 'pet.chat.c47', 'pet.chat.c48',
  'pet.chat.c49', 'pet.chat.c50', 'pet.chat.c51', 'pet.chat.c52', 'pet.chat.c53', 'pet.chat.c54',
  'pet.chat.c55', 'pet.chat.c56', 'pet.chat.c57', 'pet.chat.c58', 'pet.chat.c59', 'pet.chat.c60',
  'pet.chat.c61', 'pet.chat.c62', 'pet.chat.c63', 'pet.chat.c64', 'pet.chat.c65', 'pet.chat.c66',
  'pet.chat.c67', 'pet.chat.c68', 'pet.chat.c69', 'pet.chat.c70', 'pet.chat.c71', 'pet.chat.c72'
]

export const SAY_LINES: readonly MessageKey[] = [
  'pet.lines.say1',
  'pet.lines.say2',
  'pet.lines.say3',
  ...CHAT_LINES
]

export interface TrickSpeechCue {
  atMs: number
  key: MessageKey
}

/** 各动作随时间推进依次冒出的气泡台词（排序且均留出可读时长） */
export const PET_TRICK_SPEECH_CUES: Record<PetTrickId, readonly TrickSpeechCue[]> = {
  rocket: [
    { atMs: 80, key: 'pet.tricks.rocket.s1' },
    { atMs: 1300, key: 'pet.tricks.rocket.s2' },
    { atMs: 3500, key: 'pet.tricks.rocket.s3' },
    { atMs: 7650, key: 'pet.tricks.rocket.s4' }
  ],
  cannon: [
    { atMs: 80, key: 'pet.tricks.cannon.s1' },
    { atMs: 820, key: 'pet.tricks.cannon.s2' },
    { atMs: 5050, key: 'pet.tricks.cannon.s3' }
  ],
  cloud: [
    { atMs: 150, key: 'pet.tricks.cloud.s1' },
    { atMs: 3400, key: 'pet.tricks.cloud.s2' },
    { atMs: 6950, key: 'pet.tricks.cloud.s3' }
  ],
  blackhole: [
    { atMs: 80, key: 'pet.tricks.blackhole.s1' },
    { atMs: 2500, key: 'pet.tricks.blackhole.s2' },
    { atMs: 5850, key: 'pet.tricks.blackhole.s3' }
  ],
  jelly: [
    { atMs: 80, key: 'pet.tricks.jelly.s1' },
    { atMs: 2250, key: 'pet.tricks.jelly.s2' },
    { atMs: 4200, key: 'pet.tricks.jelly.s3' }
  ],
  kungfu: [
    { atMs: 80, key: 'pet.tricks.kungfu.s1' },
    { atMs: 2150, key: 'pet.tricks.kungfu.s2' },
    { atMs: 5600, key: 'pet.tricks.kungfu.s3' }
  ],
  disco: [
    { atMs: 80, key: 'pet.tricks.disco.s1' },
    { atMs: 2600, key: 'pet.tricks.disco.s2' },
    { atMs: 5500, key: 'pet.tricks.disco.s3' }
  ],
  coffee: [
    { atMs: 80, key: 'pet.tricks.coffee.s1' },
    { atMs: 2750, key: 'pet.tricks.coffee.s2' },
    { atMs: 4850, key: 'pet.tricks.coffee.s3' }
  ],
  magic: [
    { atMs: 80, key: 'pet.tricks.magic.s1' },
    { atMs: 2400, key: 'pet.tricks.magic.s2' },
    { atMs: 5200, key: 'pet.tricks.magic.s3' }
  ],
  ninja: [
    { atMs: 80, key: 'pet.tricks.ninja.s1' },
    { atMs: 2350, key: 'pet.tricks.ninja.s2' },
    { atMs: 5300, key: 'pet.tricks.ninja.s3' }
  ],
  lucky: [
    { atMs: 80, key: 'pet.tricks.lucky.s1' },
    { atMs: 2450, key: 'pet.tricks.lucky.s2' },
    { atMs: 5200, key: 'pet.tricks.lucky.s3' }
  ],
  fish: [
    { atMs: 80, key: 'pet.tricks.fish.s1' },
    { atMs: 3000, key: 'pet.tricks.fish.s2' },
    { atMs: 6450, key: 'pet.tricks.fish.s3' }
  ],
  teleport: [
    { atMs: 80, key: 'pet.tricks.teleport.s1' },
    { atMs: 1350, key: 'pet.tricks.teleport.s2' },
    { atMs: 4050, key: 'pet.tricks.teleport.s3' }
  ],
  patrol: [
    { atMs: 900, key: 'pet.tricks.patrol.s1' },
    { atMs: 3900, key: 'pet.tricks.patrol.s2' },
    { atMs: 8000, key: 'pet.tricks.patrol.s3' },
    { atMs: 11900, key: 'pet.tricks.patrol.s4' }
  ]
}

export function bubbleDurationMs(text: string): number {
  // 中文按全宽计、英文与数字按半宽折算阅读时长，长名言给足阅读时间
  let weight = 0
  for (const ch of text) weight += ch.charCodeAt(0) > 0x2e7f ? 1 : 0.52
  return Math.min(9500, Math.max(3000, Math.round(1500 + weight * 135)))
}

export function trickDurationMs(id: PetTrickId): number {
  return PET_TRICK_DURATION_MS[id]
}
