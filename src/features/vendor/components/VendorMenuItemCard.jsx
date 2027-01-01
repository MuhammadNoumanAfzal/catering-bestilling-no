import { useTranslation } from "react-i18next";
import { formatCurrency } from "../../menu/utils/formatters";
import { FiStar } from "react-icons/fi";
import { displayProductRating } from "../../menu/utils/productRating.js";
import { descriptionText } from "../../../components/shared/descriptionFormatting.js";

export default function VendorMenuItemCard({ item, onClick }) {
  const { t } = useTranslation();
  const tagLabel = item.tagKey
    ? t(`vendor.itemTags.${item.tagKey}`, { defaultValue: item.tag })
    : item.tag;
  return (
    <article
      onClick={onClick}
      className="overflow-hidden rounded-[22px] border border-[#eadfd7] bg-white shadow-[0_10px_28px_rgba(35,22,12,0.08)] transition duration-200 hover:-translate-y-[2px] hover:border-[#d7c4b4] hover:shadow-[0_18px_34px_rgba(35,22,12,0.12)] cursor-pointer"
    >
      <div className="relative h-[165px] overflow-hidden bg-[#f2f2f2] sm:h-[175px]">
        <img
          src={item.image}
          alt={item.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-300 hover:scale-105"
        />
      </div>

      <div className="space-y-2.5 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center gap-2">
          {item.subcategory ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#cf6e38] sm:text-xs">
              {item.subcategory}
            </p>
          ) : null}

          {item.tag ? (
            <span className="inline-flex rounded-full bg-[#fff1eb] px-2 py-0.5 text-[10px] font-medium text-[#cf5d2e]">
              {tagLabel}
            </span>
          ) : null}
        </div>

        <div className="flex items-start justify-between gap-2"><h4 className="min-w-0 whitespace-normal break-words text-[1.28rem] font-semibold leading-tight text-[#1a1a1a] sm:text-[1.42rem]">
          {item.title}
        </h4>{displayProductRating(item.rating) && <span className="inline-flex shrink-0 items-center gap-1 pt-1 text-sm font-semibold text-[#3a342f]"><FiStar aria-hidden="true" className="fill-[#f4b400] text-[#f4b400]"/>{displayProductRating(item.rating)}</span>}</div>
        {item.serves ? (
          <p className="text-[0.98rem] font-medium text-[#3a342f]">
            {t("vendor.feeds", { count: item.serves })}
          </p>
        ) : null}

        {item.detailLines?.length ? (
          <div className="space-y-1.5">
            {item.detailLines.slice(0, 2).map((detail) => {
              const cleanDetail = descriptionText(detail);
              return cleanDetail ? (
                <p
                  key={detail}
                  className="line-clamp-2 text-[0.9rem] leading-5 text-[#746b63]"
                >
                  {cleanDetail}
                </p>
              ) : null;
            })}
          </div>
        ) : null}

        {item.allergens?.length ? (
          <p className="line-clamp-2 text-[0.9rem] leading-5 text-[#746b63]">
            {t("vendor.allergens", {
              allergens: item.allergens.join(", "),
            })}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {item.dietaryLabels?.slice(0, 3).map((label) => (
            <span
              key={label}
              className="inline-flex rounded-full bg-[#faf4ee] px-3 py-1 text-xs font-medium lowercase text-[#7a6b5e]"
            >
              {label}
            </span>
          ))}
        </div>

        <p className="text-[14px] font-medium leading-5 text-[#555]">
          {formatCurrency(item.price)}
        </p>
      </div>
    </article>
  );
}
