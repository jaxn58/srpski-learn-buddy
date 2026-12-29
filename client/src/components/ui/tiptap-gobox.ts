import { Node, mergeAttributes } from '@tiptap/core'

export interface GoBoxOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    goBox: {
      setGoBox: () => ReturnType
      toggleGoBox: () => ReturnType
    }
  }
}

export const GoBox = Node.create<GoBoxOptions>({
  name: 'goBox',

  group: 'block',

  content: 'block+',

  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[class*="bg-[color:var(--green-soft)]"]',
        getAttrs: (node) => {
          if (typeof node === 'string') return false
          const element = node as HTMLElement
          return element.classList.contains('bg-[color:var(--green-soft)]') ? {} : false
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: 'p-4 border rounded-lg bg-[color:var(--green-soft)] border-[color:var(--line-soft)]',
      }),
      0,
    ]
  },

  addCommands() {
    return {
      setGoBox:
        () =>
        ({ commands }) => {
          return commands.wrapIn(this.name)
        },
      toggleGoBox:
        () =>
        ({ commands }) => {
          return commands.toggleWrap(this.name)
        },
    }
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-g': () => this.editor.commands.toggleGoBox(),
    }
  },
})
