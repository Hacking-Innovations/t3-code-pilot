import { createCn } from "cn/config"

/**
 * shadcn's `cn`, extended so our display type utilities (app/globals.css
 * `type-display-*`, which set font family, size, line height and weight)
 * override shadcn base classes such as `text-base font-medium`.
 */
export const cn = createCn<"type-display">({
  extend: {
    classGroups: { "type-display": [{ "type-display": ["3xl", "2xl", "xl"] }] },
    conflictingClassGroups: {
      "type-display": ["font-size", "font-weight", "font-family", "leading"],
    },
  },
})
