/** 桌面宠物窗口文案 */

export const pet = {
  name: '月灵',
  a11y: '月灵桌宠：点击互动，拖拽移动，双击打开 MoonGlass，右键查看更多选项',
  lines: {
    hello: '你好呀，我是月灵～',
    petted1: '嘿嘿，好舒服～',
    petted2: '再摸摸我嘛！',
    petted3: '今天也要加油做芯片哦！',
    petted4: '月灵一直陪着你～',
    petted5: '呜哇，好痒呀～',
    dropped: '放我下来啦～',
    openMain: '来啦，这就打开 MoonGlass！',
    say1: '记得随时保存代码哦！',
    say2: '方案评审一定没问题的！',
    say3: '累了就看看远方休息一下吧～'
  },
  menu: {
    openMain: '打开 MoonGlass',
    say: '说句话',
    resetPosition: '回到右下角',
    closePet: '关闭桌宠'
  },
  toggle: {
    label: '桌面宠物',
    hint: '在桌面悬浮显示 MoonGlass 桌宠，支持通知气泡提醒与双击快速回到主窗口。',
    show: '开启桌面宠物',
    hide: '关闭桌面宠物',
    on: '已开启',
    off: '已关闭'
  }
}

export type PetMessages = typeof pet
