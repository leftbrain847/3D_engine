// Schema patches for the football kit: a new field is a gridiron.
export const schema = {
  field: { 'markings.style': { default: 'gridiron' } },
};

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = { schema };
