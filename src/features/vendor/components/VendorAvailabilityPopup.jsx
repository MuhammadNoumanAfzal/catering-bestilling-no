import { FiClock, FiShoppingBag, FiStar, FiX } from "react-icons/fi";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

const DAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function parseGroupedSchedule(label) {
  const raw = String(label || "").trim();
  if (!raw || !raw.includes("|")) return null;

  // Strip leading day-list prefix like "Tue, Wed, Thu, Fri, Sat, Sun, Mon: "
  const cleaned = raw.replace(/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:,\s*)?)+:\s*/i, "");
  const parts = cleaned.split("|").map((p) => p.trim()).filter(Boolean);
  const byDay = new Map();

  for (const part of parts) {
    const match = part.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*:\s*(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/i);
    if (!match) return null;
    const day = match[1].charAt(0).toUpperCase() + match[1].slice(1, 3).toLowerCase();
    const start = match[2];
    const end = match[3];
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push({ start, end });
  }

  if (byDay.size === 0) return null;

  return DAY_ORDER.filter((day) => byDay.has(day)).map((day) => {
    const slots = byDay.get(day).sort((a, b) => a.start.localeCompare(b.start));
    const range = `${slots[0].start} – ${slots[slots.length - 1].end}`;
    return { day, range, count: slots.length };
  });
}

function VendorSuggestionCard({ vendor }) {
  const { t } = useTranslation();

  return (
    <Link
      to={`/vendor/${vendor.slug}`}
      className="group block cursor-pointer overflow-hidden rounded-[14px] border border-[#e7dcd3] bg-white text-left shadow-[0_4px_14px_rgba(35,22,13,0.04)] transition hover:-translate-y-0.5 hover:border-[#cf6e38]"
    >
      <img
        src={vendor.banner}
        alt={vendor.name}
        className="h-[80px] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
      />
      <div className="p-2.5">
        <p className="line-clamp-2 text-[13px] font-bold leading-[1.25] text-[#14100d]">
          {vendor.name}
        </p>
        <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#3a3029]">
          <FiStar className="fill-[#f2b21b] text-[#f2b21b]" />
          <span>{Number(vendor.rating ?? 0).toFixed(1)}</span>
          <span className="text-[#6e675f]">({vendor.reviewCount})</span>
        </div>
        <span className="mt-1.5 inline-block text-[12px] font-semibold text-[#cf6e38]">
          {t("vendor.viewMenu")} →
        </span>
      </div>
    </Link>
  );
}

export default function VendorAvailabilityPopup({
  availability,
  availableRestaurants = [],
  onClose,
}) {
  const { t } = useTranslation();

  if (!availability) {
    return null;
  }

  const primaryRestaurant = availableRestaurants[0] ?? null;
  const groupedDelivery = parseGroupedSchedule(availability.delivery?.label);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-[2px]">
      <div className="relative max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-[20px] border border-[#eadfd6] bg-white p-5 shadow-[0_24px_60px_rgba(20,12,6,0.22)] sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#ebe0d6] bg-[#faf7f4] text-[#14100d] transition hover:border-[#cf6e38] hover:bg-[#fff3eb] hover:text-[#cf6e38]"
          aria-label={t("vendor.closeAvailabilityPopup")}
        >
          <FiX className="text-[16px]" />
        </button>

        <div className="flex items-start gap-3 pr-10">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[#f2d6c4] bg-[#fff3eb] text-[#cf6e38]">
            <FiClock className="text-[18px]" />
          </span>
          <div>
            <h2 className="text-[18px] font-bold leading-snug text-[#14100d] sm:text-[19px]">
              {t("vendor.catererClosed")}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#3a3029]">
              {t("vendor.deliveryHours")}
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-[16px] border border-[#efe6de] bg-[#faf7f4]">
          <div className="border-b border-[#efe6de] bg-[#fffaf6] px-4 py-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c45f2b]">
              {t("vendor.deliveryHours")}
            </p>
          </div>

          <div className="p-3.5">
            {groupedDelivery ? (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {groupedDelivery.map(({ day, range }) => (
                  <div
                    key={day}
                    className="flex items-center justify-between rounded-[10px] border border-[#efe6de] bg-white px-3 py-2 text-[12.5px]"
                  >
                    <span className="font-bold text-[#14100d]">{day}</span>
                    <span className="font-semibold tabular-nums text-[#3a3029]">{range}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] font-medium leading-5 text-[#2f2722]">
                {availability.delivery?.label}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#efe6de] bg-white px-4 py-3 text-[12.5px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#14100d]">
              <FiShoppingBag className="text-[#cf6e38]" />
              {t("vendor.takeoutHours")}
            </span>
            <span className="font-medium text-[#3a3029]">
              {availability.takeout?.label}
            </span>
          </div>
        </div>

        {availableRestaurants.length > 0 ? (
          <>
            <p className="mt-4 text-[13px] font-medium text-[#2f2722]">
              {t("vendor.availableSuggestion")}
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {availableRestaurants.slice(0, 3).map((vendor) => (
                <VendorSuggestionCard key={vendor.slug} vendor={vendor} />
              ))}
            </div>

            {primaryRestaurant ? (
              <div className="mt-5 flex justify-end">
                <Link
                  to={`/vendor/${primaryRestaurant.slug}`}
                  className="inline-flex cursor-pointer items-center justify-center rounded-[10px] bg-[#cf6e38] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-[0_6px_16px_rgba(207,110,56,0.24)] transition hover:bg-[#b95d2b]"
                >
                  {t("vendor.viewAvailableRestaurant")}
                </Link>
              </div>
            ) : null}
          </>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-[#3a3029]">
              {t("vendor.noAlternatives")}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-[#cf6e38] px-4 py-2 text-[13px] font-bold text-white transition hover:bg-[#b95d2b]"
            >
              OK
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
