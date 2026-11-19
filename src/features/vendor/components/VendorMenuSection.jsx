import RichDescription from "../../../components/shared/RichDescription";
import VendorMenuItemCard from "./VendorMenuItemCard";
import { useTranslation } from "react-i18next";

export default function VendorMenuSection({ section, onItemClick }) {
  const { t } = useTranslation();
  const sectionDescription =
    section.description || section.items[0]?.description || "";

  return (
    <section className="scroll-mt-36 rounded-[20px] border border-[#efe4da] bg-[#fffdfa] p-4 sm:p-5">
      <div className="max-w-3xl">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#cf6e38]">
          {t("vendor.menuCategory")}
        </p>
        <h3 className="mt-2 type-h4 text-[#111]">{section.title}</h3>
        {sectionDescription ? (
          <RichDescription className="mt-2 text-[15px] leading-6 text-[#756b61]" value={sectionDescription} />
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {section.items.map((item) => (
          <VendorMenuItemCard
            key={item.id}
            item={item}
            onClick={() => onItemClick(item)}
          />
        ))}
      </div>
    </section>
  );
}
