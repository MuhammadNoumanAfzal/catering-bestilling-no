import { createReturnState } from "../../utils/returnNavigation.js";
import {menuPath as buildMenuPath} from "../../features/menu/utils/menuRoutes.js";
import { FiStar } from "react-icons/fi";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePostalCodePrompt } from "../../features/location/PostalCodePromptContext";
import { displayProductRating } from "../../features/menu/utils/productRating.js";

export default function MenuCard({
  id,
  image,
  title,
  vendor,
  vendorSlug,
  vendorData,
  rating,
  price,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { requirePostalCodeForMenu } = usePostalCodePrompt();
  const menuPath = vendorSlug && id
    ? buildMenuPath(vendorSlug,{title})
    : vendorSlug
      ? `/vendor/${encodeURIComponent(vendorSlug)}`
      : "";

  const handleClick = () => {
    if (!menuPath) {
      return;
    }

    requirePostalCodeForMenu({
      vendor: vendorData,
      onAvailable: () => {
        navigate(menuPath, {
          state: {...createReturnState(location),catalogPreview:{path:menuPath,name:title,image,price}},
        });
      },
    });
  };

  return (
    <article
      className="group cursor-pointer"
      onClick={handleClick}
    >
      <div className="overflow-hidden rounded-[22px] bg-[#f2f2f2]">
        <img
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          className="h-[200px] w-full object-cover transition duration-300 group-hover:scale-105 sm:h-[220px] md:h-[260px]"
        />
      </div>

      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="type-h4 min-w-0 flex-1 whitespace-normal break-words leading-snug text-[#191919]">{title}</h3>

        {displayProductRating(rating) && <div className="type-h6 flex shrink-0 items-center gap-1 text-[#2c2c2c]">
          <FiStar className="text-[12px] fill-[#f4b400] text-[#f4b400]" />
          <span>{displayProductRating(rating)}</span>
        </div>}
      </div>

      <div className="type-subpara mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[#666]">
        <span className="min-w-0 truncate">{vendor}</span>
      </div>
      <p className="mt-1.5 text-[16px] font-semibold leading-6 text-[#302923]">{price}</p>

      <div className="type-subpara mt-2 inline-flex items-center rounded-full bg-[#fff1eb] px-2.5 py-1 text-[#ff6a3d]">
        {t("browse.availableNow")}
      </div>
    </article>
  );
}
