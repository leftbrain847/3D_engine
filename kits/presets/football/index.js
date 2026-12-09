// Football presets: field and stadium specs as JSON beside this file (index.json lists them per spec kind).
export const presets = { url: new URL('./', import.meta.url).href };

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = { presets: [presets] };
