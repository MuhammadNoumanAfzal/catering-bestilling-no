import { useState } from "react";
import { useTranslation } from "react-i18next";
import BrowseMenuSection from "../../browse/components/BrowseMenuSection";
import BrowseTabs from "../../browse/components/BrowseTabs";
import BrowseCategoryStrip from "../../../components/shared/BrowseCategoryStrip";
import BrowseFilterBar from "../../../components/shared/BrowseFilterBar";

export default function FoodBrowsePreviewSection({
  categories = [],
  dietaryOptions = [],
  moreOptions = [],
  selectedCategory,
  categoryChips = [],
  onCategoryChange,
  previewItems,
  totalItems,
  activeCategoryLabel,
  onSeeAllClick,
  showPreviewMenu = true,
  browseMode = "food-type",
  onBrowseModeChange,
}) {
  const { t } = useTranslation();
  const [showMorePanel, setShowMorePanel] = useState(false);
  const [hasAppliedFilters, setHasAppliedFilters] = useState(false);
  const shouldShowPreviewMenu = Boolean(showPreviewMenu || activeCategoryLabel || hasAppliedFilters);

  return (
    <section className="overflow-x-clip bg-white px-4 py-6 sm:px-8 lg:px-20">
      <div className="relative mx-auto w-full max-w-7xl">
        <BrowseTabs activeId={browseMode} onTabChange={onBrowseModeChange} gapless showCenterDivider />

        <BrowseCategoryStrip
          activeCategory={selectedCategory}
          categories={categories}
          moreOptions={moreOptions}
          isOpen={showMorePanel}
          onOpenChange={setShowMorePanel}
          onCategoryChange={onCategoryChange}
        />

        <BrowseFilterBar
          categoryChips={categoryChips}
          onClearCategories={() => onCategoryChange(null)}
          dietaryOptions={dietaryOptions}
          onControlInteract={() => setShowMorePanel(false)}
          onApply={() => {
            setShowMorePanel(false);
            setHasAppliedFilters(true);
          }}
          resultsAnchorId="home-browse-results"
        />
      </div>

      {showPreviewMenu && shouldShowPreviewMenu ? (
        <BrowseMenuSection
          sectionId="home-browse-results"
          title={
            activeCategoryLabel
              ? t("home.menuTitleWithCategory", { category: activeCategoryLabel })
              : t("home.menuTitle")
          }
          items={previewItems}
          totalItems={totalItems}
          activeCategoryLabel={activeCategoryLabel}
          onSeeAllClick={onSeeAllClick}
        />
      ) : null}
    </section>
  );
}
