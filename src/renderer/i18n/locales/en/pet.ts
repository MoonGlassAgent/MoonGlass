import type { PetMessages } from '../zh-CN/pet'

export const pet: PetMessages = {
  name: 'Luna',
  a11y: 'Luna desktop pet: click to interact, drag to move, double-click to open MoonGlass, right-click for more options',
  lines: {
    hello: "Hi there, I'm Luna~",
    petted1: 'Hehe, that feels nice~',
    petted2: 'Pet me again!',
    petted3: "Let's make great chips today!",
    petted4: "I'm right here with you~",
    petted5: 'Wah, that tickles~',
    dropped: 'Put me down please~',
    openMain: 'Coming right up, opening MoonGlass!',
    say1: "Remember to save your code!",
    say2: "You'll ace that design review!",
    say3: 'Take a break and look far away for a bit~'
  },
  menu: {
    openMain: 'Open MoonGlass',
    say: 'Say something',
    resetPosition: 'Reset to bottom-right',
    closePet: 'Hide desktop pet'
  },
  toggle: {
    label: 'Desktop pet',
    hint: 'Float the MoonGlass desktop pet on screen with notification bubbles and double-click to focus the main window.',
    show: 'Show desktop pet',
    hide: 'Hide desktop pet',
    on: 'On',
    off: 'Off'
  }
}
