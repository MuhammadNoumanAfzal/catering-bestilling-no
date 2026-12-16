export function normalizeCategorySelection(selection) {
  if (Array.isArray(selection)) {
    const normalizedSelection = selection
      .map((item) => `${item ?? ""}`.trim())
      .filter(Boolean);

    if (normalizedSelection.length === 0) {
      return null;
    }

    return normalizedSelection;
  }

  const normalizedSelection = `${selection ?? ""}`.trim();
  return normalizedSelection || null;
}

export function formatCategoryLabel(selection) {
  const normalizedSelection = normalizeCategorySelection(selection);

  if (Array.isArray(normalizedSelection)) {
    return normalizedSelection.join(", ");
  }

  return normalizedSelection;
}

export function matchesCategorySelection(tags = [], selection) {
  const normalizedSelection = normalizeCategorySelection(selection);

  if (!normalizedSelection) {
    return true;
  }

  const normalizedTags = tags.map((tag) => `${tag ?? ""}`.trim()).filter(Boolean);

  return Array.isArray(normalizedSelection)
    ? normalizedSelection.some((tag) => normalizedTags.includes(tag))
    : normalizedTags.includes(normalizedSelection);
}

export function filterItemsByCategory(
  items,
  selection,
  getTags = (item) => item?.categoryTags ?? [],
) {
  return items.filter((item) => matchesCategorySelection(getTags(item), selection));
}

export function getCategoryParamValue(selection) {
  const normalizedSelection = normalizeCategorySelection(selection);

  if (Array.isArray(normalizedSelection)) {
    return normalizedSelection.join(",");
  }

  return normalizedSelection;
}

export function parseCategoryParamValue(value) {
  if (!value) {
    return null;
  }

  const categories = `${value}`
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && item.toLowerCase() !== "all");

  if (categories.length === 0) {
    return null;
  }

  return categories.length === 1 ? categories[0] : categories;
}

export function parseCategorySearchParams(params) {
  const values = [params.get("category"), params.get("foodTypes"), params.get("occasions")]
    .flatMap((value) => (value || "").split(","))
    .map((value) => value.trim())
    .filter((value) => value && value.toLowerCase() !== "all");
  return parseCategoryParamValue([...new Set(values)].join(","));
}

export function toggleCategorySelection(selection, value) {
  const normalized = normalizeCategorySelection(selection);
  const values = [...new Set(Array.isArray(normalized) ? normalized : normalized ? [normalized] : [])];
  const next = values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  return next.length ? next : null;
}
